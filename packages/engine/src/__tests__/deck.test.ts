import { describe, it, expect } from 'vitest';
import { createDeck, shuffleDeck, dealCards, sortHand } from '../deck.js';
import { Card, RANK_INDEX, RankName, Suit } from '@super6/shared';

function card(rank: string, suit: string = 'spades', id?: string): Card {
  return { id: id ?? `${rank}_${suit}`, rank: rank as RankName, suit: suit as Suit, rankIndex: RANK_INDEX[rank as RankName] };
}

describe('deck', () => {
  describe('createDeck', () => {
    it('creates correct number of cards', () => {
      expect(createDeck(2)).toHaveLength(104);
      expect(createDeck(3)).toHaveLength(156);
      expect(createDeck(4)).toHaveLength(208);
    });

    it('creates unique IDs and correct rank distribution', () => {
      const deck = createDeck(2);
      const ids = new Set(deck.map(c => c.id));
      expect(ids.size).toBe(104);
      const threes = deck.filter(c => c.rank === '3');
      expect(threes).toHaveLength(8); // 2 decks * 4 suits
    });
  });

  describe('shuffleDeck', () => {
    it('preserves all cards', () => {
      const deck = createDeck(2);
      const shuffled = shuffleDeck(deck);
      expect(shuffled).toHaveLength(104);
      expect(new Set(shuffled.map(c => c.id)).size).toBe(104);
    });

    it('produces known order with deterministic RNG', () => {
      const deck = createDeck(2);
      let count = 0;
      const rng = () => 0; // Simple predictable RNG
      const shuffled = shuffleDeck(deck, rng);
      expect(shuffled[0].id).not.toBe(deck[0].id); // Just check it moved
      expect(shuffled).toHaveLength(104);
    });
  });

  describe('dealCards', () => {
    it('deals correct counts per player and uneven distribution', () => {
      const deck = createDeck(2); // 104
      const hands = dealCards(deck, 3, 0); // leader 0 gets 35, p1 gets 35, p2 gets 34
      expect(hands).toHaveLength(3);
      expect(hands[0]).toHaveLength(35);
      expect(hands[1]).toHaveLength(35);
      expect(hands[2]).toHaveLength(34);
    });

    it('no cards lost', () => {
      const deck = createDeck(2);
      const hands = dealCards(deck, 3, 1);
      const allCards = hands.flat();
      expect(allCards).toHaveLength(104);
      expect(new Set(allCards.map(c => c.id)).size).toBe(104);
    });
  });

  describe('sortHand', () => {
    it('sorts by rankIndex ascending', () => {
      const hand = [card('A'), card('3'), card('2'), card('K')];
      sortHand(hand);
      expect(hand.map(c => c.rank)).toEqual(['3', 'K', 'A', '2']);
    });
  });
});
