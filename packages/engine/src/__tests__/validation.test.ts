import { describe, it, expect } from 'vitest';
import { validatePlay, canBeat, findValidPlays } from '../validation.js';
import { Card, RANK_INDEX, RankName, Suit, ValidPlay } from '@super6/shared';

function card(rank: string, suit: string = 'spades', id?: string): Card {
  return { id: id ?? `${rank}_${suit}`, rank: rank as RankName, suit: suit as Suit, rankIndex: RANK_INDEX[rank as RankName] };
}

describe('validation', () => {
  describe('Rank ordering', () => {
    it('RANK_INDEX values are correct', () => {
      expect(RANK_INDEX['3']).toBe(0);
      expect(RANK_INDEX['4']).toBe(1);
      expect(RANK_INDEX['A']).toBe(11);
      expect(RANK_INDEX['2']).toBe(12);
    });
  });

  describe('Set validation', () => {
    it('validates single, pair, triple, quad, 5-of-a-kind', () => {
      expect(validatePlay([card('4')])).toEqual({ type: 'set', cards: [card('4')], rankIndex: 1, count: 1 });
      expect(validatePlay([card('5'), card('5')])).toMatchObject({ type: 'set', count: 2, rankIndex: 2 });
      expect(validatePlay([card('5'), card('5'), card('5')])).toMatchObject({ count: 3 });
      expect(validatePlay([card('5'), card('5'), card('5'), card('5')])).toMatchObject({ count: 4 });
      expect(validatePlay([card('5'), card('5'), card('5'), card('5'), card('5')])).toMatchObject({ count: 5 });
    });
    it('returns null for mixed ranks or empty', () => {
      expect(validatePlay([card('4'), card('5')])).toBeNull();
      expect(validatePlay([])).toBeNull();
    });
  });

  describe('Super Six', () => {
    it('validates ALL 12 valid sequences', () => {
      const seqs = [
        ['3','4','5'], ['4','5','6'], ['5','6','7'], ['6','7','8'],
        ['7','8','9'], ['8','9','10'], ['9','10','J'], ['10','J','Q'],
        ['J','Q','K'], ['Q','K','A'], ['2','3','4'], ['A','2','3']
      ];
      seqs.forEach((seq, i) => {
        const cards = [
          card(seq[0], 'spades', '1'), card(seq[0], 'hearts', '2'),
          card(seq[1], 'spades', '3'), card(seq[1], 'hearts', '4'),
          card(seq[2], 'spades', '5'), card(seq[2], 'hearts', '6')
        ];
        expect(validatePlay(cards)).toMatchObject({ type: 'super_six', strength: i });
      });
    });

    it('rejects K-A-2 and other invalid lengths/counts/mixed pairs', () => {
      expect(validatePlay([card('K'), card('K'), card('A'), card('A'), card('2'), card('2')])).toBeNull();
      expect(validatePlay([card('4'), card('4'), card('5'), card('5'), card('6'), card('6'), card('7'), card('7')])).toBeNull(); // 8 cards
      expect(validatePlay([card('4'), card('4'), card('6'), card('6'), card('8'), card('8')])).toBeNull(); // non-consecutive
      expect(validatePlay([card('4'), card('4'), card('4'), card('5'), card('6'), card('6')])).toBeNull(); // 3+1+2
    });
    
    it('6 of same rank -> Set not Super Six', () => {
      const cards = [card('4'), card('4'), card('4'), card('4'), card('4'), card('4')];
      expect(validatePlay(cards)).toMatchObject({ type: 'set', count: 6 });
    });
  });

  describe('canBeat', () => {
    it('null table -> anything beats', () => {
      expect(canBeat({ type: 'set', cards: [], count: 1, rankIndex: 0 } as any, null)).toBe(true);
    });
    it('Equal rank Set doesn\'t beat', () => {
      const p1: ValidPlay = { type: 'set', cards: [], count: 2, rankIndex: 2 } as any;
      const p2: ValidPlay = { type: 'set', cards: [], count: 2, rankIndex: 2 } as any;
      expect(canBeat(p1, p2)).toBe(false);
    });
    it('Wrong count doesn\'t beat', () => {
      const p1: ValidPlay = { type: 'set', cards: [], count: 1, rankIndex: 5 } as any;
      const p2: ValidPlay = { type: 'set', cards: [], count: 2, rankIndex: 2 } as any;
      expect(canBeat(p1, p2)).toBe(false);
    });
    it('Higher rank same count beats', () => {
      const p1: ValidPlay = { type: 'set', cards: [], count: 2, rankIndex: 5 } as any;
      const p2: ValidPlay = { type: 'set', cards: [], count: 2, rankIndex: 2 } as any;
      expect(canBeat(p1, p2)).toBe(true);
    });
    it('Super Six beats any Set', () => {
      const ss: ValidPlay = { type: 'super_six', cards: [], strength: 0, ranks: [0,1,2] } as any;
      const st: ValidPlay = { type: 'set', cards: [], count: 2, rankIndex: 12 } as any;
      expect(canBeat(ss, st)).toBe(true);
    });
    it('Set cannot beat Super Six', () => {
      const ss: ValidPlay = { type: 'super_six', cards: [], strength: 0, ranks: [0,1,2] } as any;
      const st: ValidPlay = { type: 'set', cards: [], count: 6, rankIndex: 12 } as any;
      expect(canBeat(st, ss)).toBe(false);
    });
    it('Lower Super Six doesn\'t beat higher', () => {
      const s1: ValidPlay = { type: 'super_six', cards: [], strength: 5, ranks: [] as any } as any;
      const s2: ValidPlay = { type: 'super_six', cards: [], strength: 6, ranks: [] as any } as any;
      expect(canBeat(s1, s2)).toBe(false);
    });
    it('A-2-3 (11) > 2-3-4 (10) > Q-K-A (9)', () => {
      const s9: ValidPlay = { type: 'super_six', cards: [], strength: 9, ranks: [] as any } as any;
      const s10: ValidPlay = { type: 'super_six', cards: [], strength: 10, ranks: [] as any } as any;
      const s11: ValidPlay = { type: 'super_six', cards: [], strength: 11, ranks: [] as any } as any;
      expect(canBeat(s11, s10)).toBe(true);
      expect(canBeat(s10, s9)).toBe(true);
    });
  });

  describe('findValidPlays', () => {
    it('finds correct plays for a given hand and table', () => {
      const hand = [card('4'), card('4', 'hearts'), card('5'), card('5', 'hearts'), card('6'), card('6', 'hearts')];
      const plays = findValidPlays(hand, null);
      expect(plays.length).toBeGreaterThan(0);
      expect(plays.some(p => p.type === 'super_six')).toBe(true);
      
      const st: ValidPlay = { type: 'set', cards: [], count: 2, rankIndex: 2 } as any; // Pair of 5s
      const beatsTable = findValidPlays(hand, st);
      expect(beatsTable.some(p => p.type === 'set' && p.count === 2 && p.rankIndex === 3)).toBe(true); // Pair of 6s
      expect(beatsTable.some(p => p.type === 'set' && p.count === 2 && p.rankIndex === 1)).toBe(false); // Pair of 4s
    });
  });
});
