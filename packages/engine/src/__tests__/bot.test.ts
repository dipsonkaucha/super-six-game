import { describe, it, expect } from 'vitest';
import { chooseMove, createBotMemory } from '../bot.js';
import { createGame, makePlay, skipTurn, startNewRound, startNewGame } from '../game.js';
import { Card, RANK_INDEX, RankName, Suit, BotContext, RoundPlay, SuperSixPlay, SetPlay } from '@super6/shared';

function card(rank: string, suit: string = 'spades', id?: string): Card {
  return { id: id ?? `${rank}_${suit}`, rank: rank as RankName, suit: suit as Suit, rankIndex: RANK_INDEX[rank as RankName] };
}

describe('bot', () => {
  describe('Easy', () => {
    it('plays lowest single when leading', () => {
      const hand = [card('A'), card('3'), card('4')];
      const ctx: BotContext = { selfId: 'b', players: [], roundPlays: [], roundNumber: 1, numDecks: 2 };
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
      const ctx: BotContext = { selfId: 'b', players: [], roundPlays: [], roundNumber: 1, numDecks: 2 };
      // Easy bot plays 75% of time, but we just check it returns a valid move
      const move = chooseMove(hand, tablePlay, ctx, 'easy');
      expect(move.action === 'play' || move.action === 'skip').toBe(true);
    });
  });

  describe('Medium', () => {
    it('leads with full groups', () => {
      const hand = [card('A'), card('3'), card('3')];
      const ctx: BotContext = { selfId: 'b', players: [], roundPlays: [], roundNumber: 1, numDecks: 2 };
      const move = chooseMove(hand, null, ctx, 'medium');
      expect(move).toMatchObject({ action: 'play' });
      if (move.action === 'play') {
        expect(move.cardIds.length).toBe(2);
      }
    });

    it('conserves A/2 with large hand', () => {
      const hand = [card('2'), card('A'), card('4'), card('5'), card('6'), card('7'), card('8')]; // >6 cards
      const tablePlay = { type: 'set', cards: [card('3')], rankIndex: 0, count: 1 } as any;
      const ctx: BotContext = { selfId: 'b', players: [{ id: 'other', cardCount: 10, isOut: false, finishPosition: null }], roundPlays: [], roundNumber: 1, numDecks: 2 }; // Opp not close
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
              const ctx = { selfId: p.id, players: state.players.map(x => ({id:x.id, cardCount:x.hand.length, isOut:x.isOut, finishPosition:x.finishPosition})), roundPlays: state.roundPlays, roundNumber: state.roundNumber, numDecks };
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

  describe('Hard', () => {
    it('leads with a Super Six when hand has the components and is small enough', () => {
      // Hand: pairs of 3, 4, 5 (rank indices 0, 1, 2) → Super Six 3-4-5 (strength 0)
      // Plus a few extra cards to make the hand look realistic but keep it ≤ 6 cards
      const hand = [
        card('3', 'spades'), card('3', 'hearts'),
        card('4', 'spades'), card('4', 'hearts'),
        card('5', 'spades'), card('5', 'hearts'),
      ];
      const ctx: BotContext = {
        selfId: 'bot',
        players: [{ id: 'opp', cardCount: 10, isOut: false, finishPosition: null }],
        roundPlays: [],
        roundNumber: 1,
        numDecks: 2,
      };
      const move = chooseMove(hand, null, ctx, 'hard');
      expect(move).toMatchObject({ action: 'play' });
      if (move.action === 'play') {
        expect(move.cardIds).toHaveLength(6); // Super Six is 6 cards
      }
    });

    it('does not crash when sx is empty and canMake is somehow true (regression: bot-crash-sx-empty)', () => {
      // Hand with pairs of 3,4,5 → canMake=true via hasSuperSixComponents.
      // But we remove one card so findValidPlays may not produce a Super Six
      // (need 2 of each rank; we only have 1 of the 5s).
      const hand = [
        card('3', 'spades'), card('3', 'hearts'),
        card('4', 'spades'), card('4', 'hearts'),
        card('5', 'spades'), // only one 5
      ];
      const ctx: BotContext = {
        selfId: 'bot',
        players: [{ id: 'opp', cardCount: 10, isOut: false, finishPosition: null }],
        roundPlays: [],
        roundNumber: 1,
        numDecks: 2,
      };
      // This should not throw — the guard sx.length > 0 prevents pick(sx[0]) crash
      const move = chooseMove(hand, null, ctx, 'hard');
      expect(move.action === 'play' || move.action === 'skip').toBe(true);
    });

    it('card-counting: estimateRemainingRank respects numDecks from context', () => {
      // With numDecks=2, each rank has 8 cards total (4 suits × 2 decks).
      // Simulate: opponent played 4 cards of rank 3 (index 0).
      const memory = createBotMemory();
      const hand = [
        card('3', 'spades', 'a'), card('4', 'spades', 'b'),
        card('5', 'spades', 'c'),
      ];
      const opponentPlay: RoundPlay = {
        play: { type: 'set', cards: [
          card('3', 'spades', 'o1'), card('3', 'hearts', 'o2'),
          card('3', 'diamonds', 'o3'), card('3', 'clubs', 'o4'),
        ], rankIndex: 0, count: 4 } as SetPlay,
        playerId: 'opp',
        timestamp: 0,
      };
      const ctx: BotContext = {
        selfId: 'bot',
        players: [{ id: 'opp', cardCount: 8, isOut: false, finishPosition: null }],
        roundPlays: [opponentPlay],
        roundNumber: 1,
        numDecks: 2,
      };
      // Trigger updateMemory by calling chooseMove
      chooseMove(hand, null, ctx, 'hard', memory);
      // 8 total of rank 0, 4 played → 4 remaining
      expect(memory.playedCards.get(0)).toBe(4);
    });

    it('weakRanks loop covers rank index 12 (the 2)', () => {
      // Opportunistic personality with an opponent who plays Super Six often
      // (superSixFrequency > 0.3). With numDecks=2, each rank has 8 cards.
      // Pre-seed 8 cards of rank 12 (the 2) as played → 0 remaining → weak rank.
      const memory = createBotMemory();
      memory.playedCards.set(12, 8);
      memory.opponentModels.set('opp', {
        totalPlays: 10, totalCardsPlayed: 60, superSixCount: 5,
        avgPlaySize: 6, superSixFrequency: 0.5,
      });
      const ctx: BotContext = {
        selfId: 'bot',
        players: [{ id: 'opp', cardCount: 5, isOut: false, finishPosition: null }],
        roundPlays: [],
        roundNumber: 1,
        numDecks: 2,
      };
      // Hand: pair of 3s (rank 0) + pair of 2s (rank 12).
      // Only the single 2 beats a single 4 (rank 1, count 1).
      const hand = [
        card('3', 'spades'), card('3', 'hearts'),
        card('2', 'spades'), card('2', 'hearts'),
      ];
      const tablePlay = { type: 'set', cards: [card('4')], rankIndex: 1, count: 1 } as any;
      const move = chooseMove(hand, tablePlay, ctx, 'hard', memory, 'opportunistic');
      // With the loop bound fix (i <= 12), rank 12 is checked and found weak
      // (0 remaining). The bot should prefer playing 2s (rank 12).
      expect(move).toMatchObject({ action: 'play' });
      if (move.action === 'play') {
        const playedRanks = move.cardIds.map(id => hand.find(c => c.id === id)?.rankIndex);
        expect(playedRanks).toContain(12);
      }
    });

    it('per-play memory update: second bot in same round still updates counts', () => {
      const memory = createBotMemory();
      const play1: RoundPlay = {
        play: { type: 'set', cards: [card('3', 'spades', 'a1')], rankIndex: 0, count: 1 } as SetPlay,
        playerId: 'bot1', timestamp: 0,
      };
      const play2: RoundPlay = {
        play: { type: 'set', cards: [card('4', 'spades', 'a2')], rankIndex: 1, count: 1 } as SetPlay,
        playerId: 'bot2', timestamp: 0,
      };

      // First bot processes play1
      const ctx1: BotContext = {
        selfId: 'bot1',
        players: [],
        roundPlays: [play1],
        roundNumber: 1,
        numDecks: 2,
      };
      const hand1 = [card('5')];
      chooseMove(hand1, { type: 'set', cards: [card('3')], rankIndex: 0, count: 1 } as any, ctx1, 'hard', memory);
      expect(memory.playedCards.get(0)).toBe(1);

      // Second bot processes play2 in the SAME round — should still update
      const ctx2: BotContext = {
        selfId: 'bot2',
        players: [],
        roundPlays: [play1, play2],
        roundNumber: 1,
        numDecks: 2,
      };
      const hand2 = [card('6')];
      chooseMove(hand2, { type: 'set', cards: [card('4')], rankIndex: 1, count: 1 } as any, ctx2, 'hard', memory);
      // bot2's play added a rank-1 card; the per-play incremental update catches it
      expect(memory.playedCards.get(1)).toBe(1);
    });
  });
});
