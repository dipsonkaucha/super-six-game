/** Rank names ordered by game rank (low → high): 3 is weakest, 2 is strongest. */
export const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'] as const;
export type RankName = (typeof RANKS)[number];

/** Map rank name → rank index (3=0 … 2=12). */
export const RANK_INDEX: Record<RankName, number> = {
  '3': 0, '4': 1, '5': 2, '6': 3, '7': 4, '8': 5,
  '9': 6, '10': 7, 'J': 8, 'Q': 9, 'K': 10, 'A': 11, '2': 12,
};

/** Reverse lookup: index → rank name. */
export const RANK_BY_INDEX: readonly RankName[] = [...RANKS];

export const SUITS = ['spades', 'hearts', 'diamonds', 'clubs'] as const;
export type Suit = (typeof SUITS)[number];

export const RED_SUITS: readonly Suit[] = ['hearts', 'diamonds'];

/**
 * Every valid Super Six sequence.
 *
 * A Super Six is exactly 6 cards: 3 consecutive ranks, 2 cards of each.
 * Strength ranking (low → high):
 *   3-4-5 (0) < 4-5-6 (1) < … < Q-K-A (9) < 2-3-4 (10) < A-2-3 (11)
 *
 * Note: K-A-2 is NOT valid. No other wrap-around is valid.
 */
export const SUPER_SIX_SEQUENCES: ReadonlyArray<{
  ranks: readonly [number, number, number];
  strength: number;
}> = [
  { ranks: [0, 1, 2], strength: 0 },    // 3-4-5
  { ranks: [1, 2, 3], strength: 1 },    // 4-5-6
  { ranks: [2, 3, 4], strength: 2 },    // 5-6-7
  { ranks: [3, 4, 5], strength: 3 },    // 6-7-8
  { ranks: [4, 5, 6], strength: 4 },    // 7-8-9
  { ranks: [5, 6, 7], strength: 5 },    // 8-9-10
  { ranks: [6, 7, 8], strength: 6 },    // 9-10-J
  { ranks: [7, 8, 9], strength: 7 },    // 10-J-Q
  { ranks: [8, 9, 10], strength: 8 },   // J-Q-K
  { ranks: [9, 10, 11], strength: 9 },  // Q-K-A
  { ranks: [12, 0, 1], strength: 10 },  // 2-3-4
  { ranks: [11, 12, 0], strength: 11 }, // A-2-3
];

/** Config constant: leader-after-loser direction. true = clockwise (next seat index). */
export const LEADER_AFTER_LOSER_CLOCKWISE = true;

/** Number of cards in a Super Six play. */
export const SUPER_SIX_SIZE = 6;
