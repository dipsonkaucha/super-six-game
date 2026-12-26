import { describe, it, expect } from 'vitest';
import { chooseMove } from '../bot.js';
import { createGame, makePlay, skipTurn, startNewRound } from '../game.js';
import { Card, RANK_INDEX, RankName, Suit, BotContext } from '@super6/shared';

function card(rank: string, suit: string = 'spades', id?: string): Card {
  return { id: id ?? `${rank}_${suit}`, rank: rank as RankName, suit: suit as Suit, rankIndex: RANK_INDEX[rank as RankName] };
}

describe('bot', () => {
  describe('Easy', () => {
    it('plays lowest single when leading', () => {
      const hand = [card('A'), card('3'), card('4')];
      const ctx: BotContext = { selfId: 'b', players: [], roundPlays: [], roundNumber: 1 };
      const move = chooseMove(hand, null, ctx, 'easy');
      expect(move).toMatchObject({ action: 'play' });
      if (move.action === 'play') {
        expect(move.cardIds.length).toBe(1);
        expect(move.cardIds[0]).toContain('3');
      }
    });

    it('plays when following (mostly)', () => {
      const hand = [card('4')];
      const tablePlay = { type: 'set', cards: [card('3')], rankIndex: 0, count: 1 } as any;
      const ctx: BotContext = { selfId: 'b', players: [], roundPlays: [], roundNumber: 1 };
      // Easy bot plays 75% of time, but we just check it returns a valid move
      const move = chooseMove(hand, tablePlay, ctx, 'easy');
      expect(move.action === 'play' || move.action === 'skip').toBe(true);
    });
  });

  describe('Medium', () => {
    it('leads with full groups', () => {
      const hand = [card('A'), card('3'), card('3')];
      const ctx: BotContext = { selfId: 'b', players: [], roundPlays: [], roundNumber: 1 };
      const move = chooseMove(hand, null, ctx, 'medium');
      expect(move).toMatchObject({ action: 'play' });
      if (move.action === 'play') {
        expect(move.cardIds.length).toBe(2);
      }
    });

    it('conserves A/2 with large hand', () => {
      const hand = [card('2'), card('A'), card('4'), card('5'), card('6'), card('7'), card('8')]; // >6 cards
      const tablePlay = { type: 'set', cards: [card('3')], rankIndex: 0, count: 1 } as any;
      const ctx: BotContext = { selfId: 'b', players: [{ id: 'other', cardCount: 10, isOut: false, finishPosition: null }], roundPlays: [], roundNumber: 1 }; // Opp not close
      const move = chooseMove(hand, tablePlay, ctx, 'medium');
      if (move.action === 'play') {
        // Should play 4, not A or 2
        const playedCard = hand.find(c => move.cardIds.includes(c.id));
        expect(playedCard?.rankIndex).toBeLessThan(11); // Not A (11) or 2 (12)
      }
    });
  });

  describe('bot simulation', () => {
    it('completes games without errors at every player/deck count', () => {
      for (const numPlayers of [2, 3, 4, 5, 6]) {
        for (const numDecks of [2, 3, 4]) {
          for (let game = 0; game < 10; game++) {
            // Create seeded RNG unique per combo
            let seed = numPlayers * 1000 + numDecks * 100 + game;
            const rng = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
            
            const players = Array.from({length: numPlayers}, (_, i) => ({
              id: `b${i}`, name: `Bot${i}`, isBot: true, botDifficulty: 'medium' as const, seatIndex: i
            }));
            let state = createGame(players, { numDecks, turnTimerSeconds: null, gameMode: 'standard' }, rng);
            let moves = 0;
            
            while (state.phase !== 'game_over' && moves < 50000) {
              if (state.phase === 'round_end') { state = startNewRound(state).state; continue; }
              const p = state.players[state.currentPlayerIndex];
              const ctx = { selfId: p.id, players: state.players.map(x => ({id:x.id, cardCount:x.hand.length, isOut:x.isOut, finishPosition:x.finishPosition})), roundPlays: state.roundPlays, roundNumber: state.roundNumber };
              const move = chooseMove(p.hand, state.lastPlay, ctx, p.botDifficulty ?? 'medium');
              if (move.action === 'play') state = makePlay(state, p.id, move.cardIds).state;
              else state = skipTurn(state, p.id).state;
              moves++;
            }
            
            expect(state.phase).toBe('game_over');
            expect(state.finishOrder).toHaveLength(numPlayers);
            expect(state.loserId).toBeTruthy();
          }
        }
      }
    }, 120_000); // 2 min timeout
  });
});
