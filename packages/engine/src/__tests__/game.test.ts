import { describe, it, expect } from 'vitest';
import { createGame, makePlay, skipTurn, startNewRound, startNewGame } from '../game.js';
import { Card, RANK_INDEX, RankName, Suit, PlayerInit } from '@super6/shared';

function card(rank: string, suit: string = 'spades', id?: string): Card {
  return { id: id ?? `${rank}_${suit}`, rank: rank as RankName, suit: suit as Suit, rankIndex: RANK_INDEX[rank as RankName] };
}

function makeRng(s: number) {
  let seed = s;
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

describe('game', () => {
  const players: PlayerInit[] = [
    { id: 'p1', name: 'P1', isBot: false, seatIndex: 0 },
    { id: 'p2', name: 'P2', isBot: false, seatIndex: 1 },
    { id: 'p3', name: 'P3', isBot: false, seatIndex: 2 },
  ];

  describe('createGame', () => {
    it('validates player count and deck count', () => {
      expect(() => createGame([], { numDecks: 2, turnTimerSeconds: null, gameMode: 'standard' })).toThrow();
      expect(() => createGame(players, { numDecks: 1 as never, turnTimerSeconds: null, gameMode: 'standard' })).toThrow();
    });

    it('deals correct total cards for various deck counts', () => {
      for (const numDecks of [2, 3, 4] as const) {
        const state = createGame(players, { numDecks, turnTimerSeconds: null, gameMode: 'standard' }, makeRng(1));
        const total = state.players.reduce((s, p) => s + p.hand.length, 0);
        expect(total).toBe(52 * numDecks);
      }
    });
  });

  describe('makePlay', () => {
    it('valid play updates state and removes cards from hand', () => {
      const state = createGame(players, { numDecks: 2, turnTimerSeconds: null, gameMode: 'standard' }, makeRng(10));
      const cur = state.players[state.currentPlayerIndex];
      const c = cur.hand[0];
      const res = makePlay(state, cur.id, [c.id]);
      expect(res.state.lastPlay).toBeTruthy();
      expect(res.state.roundPlays).toHaveLength(1);
      expect(res.state.players[state.currentPlayerIndex].hand.find(x => x.id === c.id)).toBeFalsy();
    });

    it('rejects empty cards, wrong turn, cards not in hand', () => {
      const state = createGame(players, { numDecks: 2, turnTimerSeconds: null, gameMode: 'standard' }, makeRng(10));
      const cur = state.players[state.currentPlayerIndex];
      expect(() => makePlay(state, cur.id, [])).toThrow();
      // Wrong player
      const otherId = state.players[(state.currentPlayerIndex + 1) % 3].id;
      expect(() => makePlay(state, otherId, [cur.hand[0].id])).toThrow();
      // Card not in hand
      expect(() => makePlay(state, cur.id, ['nonexistent'])).toThrow();
    });
  });

  describe('skipTurn', () => {
    it('throws when leading (lastPlay === null)', () => {
      const state = createGame(players, { numDecks: 2, turnTimerSeconds: null, gameMode: 'standard' }, makeRng(10));
      expect(() => skipTurn(state, state.players[state.currentPlayerIndex].id)).toThrow('Cannot skip when leading');
    });

    it('works when following', () => {
      let state = createGame(players, { numDecks: 2, turnTimerSeconds: null, gameMode: 'standard' }, makeRng(10));
      const cur = state.players[state.currentPlayerIndex];
      state = makePlay(state, cur.id, [cur.hand[0].id]).state;
      // Now the next player can skip
      const next = state.players[state.currentPlayerIndex];
      const res = skipTurn(state, next.id);
      expect(res.state.skippedSinceLastPlay).toContain(next.id);
    });
  });

  describe('Turn flow', () => {
    it('round ends when all other active players skip since last play', () => {
      let state = createGame(players, { numDecks: 2, turnTimerSeconds: null, gameMode: 'standard' }, makeRng(20));
      const leader = state.players[state.currentPlayerIndex];
      state = makePlay(state, leader.id, [leader.hand[0].id]).state;

      // Both other players skip
      let p = state.players[state.currentPlayerIndex];
      state = skipTurn(state, p.id).state;
      p = state.players[state.currentPlayerIndex];
      // This skip (or auto-skip chain) should end the round
      if (state.phase === 'playing') {
        state = skipTurn(state, p.id).state;
      }
      expect(state.phase).toBe('round_end');
    });

    it('last player to play leads next round', () => {
      let state = createGame(players, { numDecks: 2, turnTimerSeconds: null, gameMode: 'standard' }, makeRng(30));
      const leaderIdx = state.currentPlayerIndex;
      const leader = state.players[leaderIdx];
      state = makePlay(state, leader.id, [leader.hand[0].id]).state;

      // Force round end: both others skip
      while (state.phase === 'playing') {
        const cur = state.players[state.currentPlayerIndex];
        if (cur.id === leader.id) break; // Shouldn't happen but guard
        state = skipTurn(state, cur.id).state;
      }
      expect(state.phase).toBe('round_end');
      expect(state.leaderIndex).toBe(leaderIdx);
    });

    it('when last player goes out, lead passes to next active clockwise', () => {
      let state = createGame(players, { numDecks: 2, turnTimerSeconds: null, gameMode: 'standard' }, makeRng(40));
      // Give current player just 1 card
      const curIdx = state.currentPlayerIndex;
      state.players[curIdx].hand = [state.players[curIdx].hand[0]];
      const curId = state.players[curIdx].id;

      state = makePlay(state, curId, [state.players[curIdx].hand[0].id]).state;

      // Player went out. Force round end by skipping remaining
      while (state.phase === 'playing') {
        const p2 = state.players[state.currentPlayerIndex];
        state = skipTurn(state, p2.id).state;
      }
      expect(state.phase).toBe('round_end');
      expect(state.players[state.leaderIndex].isOut).toBe(false);
      expect(state.players[state.leaderIndex].id).not.toBe(curId);
    });

    it('out players are skipped; game ends when 1 player remains', () => {
      let state = createGame(players, { numDecks: 2, turnTimerSeconds: null, gameMode: 'standard' }, makeRng(50));
      // Give each player 1 card of ascending rank so plays are deterministic
      state.players[0].hand = [card('3', 'spades', 'x0')];
      state.players[1].hand = [card('4', 'spades', 'x1')];
      state.players[2].hand = [card('5', 'spades', 'x2')];
      state.currentPlayerIndex = 0;
      state.leaderIndex = 0;

      // P0 leads with 3
      state = makePlay(state, 'p1', ['x0']).state;
      // P1 plays 4 (beats 3)
      if (state.phase === 'playing') {
        state = makePlay(state, 'p2', ['x1']).state;
      }
      // P2 plays 5 (beats 4) — but let's handle round_end if it occurs
      if (state.phase === 'playing') {
        state = makePlay(state, 'p3', ['x2']).state;
      }

      // After all play their single card, everyone goes out in order
      // The last remaining player (if any) is the loser
      if (state.phase === 'round_end') {
        state = startNewRound(state).state;
      }

      // With the auto-skip chain and round-end logic, we should reach game_over
      expect(state.phase).toBe('game_over');
      expect(state.finishOrder.length).toBe(3);
      expect(state.loserId).toBeTruthy();
    });
  });

  describe('startNewRound', () => {
    it('clears table, increments round, sets leader', () => {
      let state = createGame(players, { numDecks: 2, turnTimerSeconds: null, gameMode: 'standard' }, makeRng(60));
      const leaderIdx = state.currentPlayerIndex;
      const leader = state.players[leaderIdx];
      state = makePlay(state, leader.id, [leader.hand[0].id]).state;
      // Force round end
      while (state.phase === 'playing') {
        state = skipTurn(state, state.players[state.currentPlayerIndex].id).state;
      }
      const res = startNewRound(state);
      expect(res.state.lastPlay).toBeNull();
      expect(res.state.roundNumber).toBe(2);
      expect(res.state.phase).toBe('playing');
    });
  });

  describe('startNewGame', () => {
    it('loser is dealer, next player clockwise leads, all re-dealt', () => {
      let state = createGame(players, { numDecks: 2, turnTimerSeconds: null, gameMode: 'standard' }, makeRng(70));
      state.phase = 'game_over';
      state.loserId = 'p2'; // p2 index=1

      const result = startNewGame(state, makeRng(80));
      expect(result.state.dealerIndex).toBe(1);
      expect(result.state.leaderIndex).toBe(2);
      expect(result.state.roundNumber).toBe(1);
      expect(result.state.phase).toBe('playing');
      const total = result.state.players.reduce((s, p) => s + p.hand.length, 0);
      expect(total).toBe(104);
    });

    it('returns GameResult with a new_game event', () => {
      let state = createGame(players, { numDecks: 2, turnTimerSeconds: null, gameMode: 'standard' }, makeRng(70));
      state.phase = 'game_over';
      state.loserId = 'p2';

      const result = startNewGame(state, makeRng(80));
      expect(result).toHaveProperty('state');
      expect(result).toHaveProperty('events');
      expect(result.events).toHaveLength(1);
      expect(result.events[0].type).toBe('new_game');
    });
  });
});
