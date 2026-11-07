import type { Card } from '@super6/shared';
import { RANKS, RANK_INDEX, SUITS } from '@super6/shared';

/** Create a full deck from N standard 52-card decks. Each card gets a unique ID. */
export function createDeck(numDecks: number): Card[] {
  const cards: Card[] = [];
  let id = 0;
  for (let d = 0; d < numDecks; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push({ id: String(id++), rank, suit, rankIndex: RANK_INDEX[rank] });
      }
    }
  }
  return cards;
}

/** Fisher-Yates shuffle. Pass a crypto-secure RNG on the server. */
export function shuffleDeck(cards: Card[], rng: () => number = Math.random): Card[] {
  const result = [...cards];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Deal all cards round-robin starting with leaderIndex.
 * Earlier positions in dealing order get one extra card when uneven.
 */
export function dealCards(deck: Card[], numPlayers: number, leaderIndex: number): Card[][] {
  const hands: Card[][] = Array.from({ length: numPlayers }, () => []);
  for (let i = 0; i < deck.length; i++) {
    hands[(leaderIndex + i) % numPlayers].push(deck[i]);
  }
  for (const hand of hands) sortHand(hand);
  return hands;
}

/** Sort hand by rank index (low → high), ties broken by suit name. */
export function sortHand(hand: Card[]): void {
  hand.sort((a, b) => a.rankIndex - b.rankIndex || a.suit.localeCompare(b.suit));
}
