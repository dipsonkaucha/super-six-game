import type { Card, ValidPlay, SetPlay, SuperSixPlay } from '@super6/shared';
import { SUPER_SIX_SEQUENCES, RANK_BY_INDEX } from '@super6/shared';

/**
 * Validate cards as a legal play.
 * Returns the ValidPlay, or null if illegal.
 *
 * Legal plays:
 *  - Set: N≥1 cards all sharing the same rank (includes singles, pairs, …, 6+ of-a-kind with multi-deck).
 *  - Super Six: exactly 6 cards = 3 consecutive ranks × 2 cards each.
 *    6 same-rank cards are a Set, NOT a Super Six.
 */
export function validatePlay(cards: Card[]): ValidPlay | null {
  if (cards.length === 0) return null;

  // --- Set check: all same rank ---
  const firstRank = cards[0].rankIndex;
  if (cards.every(c => c.rankIndex === firstRank)) {
    return { type: 'set', cards: [...cards], rankIndex: firstRank, count: cards.length };
  }

  // --- Super Six check: exactly 6 cards, 3 consecutive ranks, 2 each ---
  if (cards.length === 6) return validateSuperSix(cards);

  return null;
}

function validateSuperSix(cards: Card[]): SuperSixPlay | null {
  const groups = new Map<number, number>(); // rankIndex → count
  for (const c of cards) groups.set(c.rankIndex, (groups.get(c.rankIndex) ?? 0) + 1);

  if (groups.size !== 3) return null;
  for (const count of groups.values()) if (count !== 2) return null;

  const rankSet = Array.from(groups.keys());
  for (const seq of SUPER_SIX_SEQUENCES) {
    const seqSet = [...seq.ranks];
    if (seqSet.every(r => rankSet.includes(r)) && rankSet.every(r => seqSet.includes(r))) {
      return { type: 'super_six', cards: [...cards], strength: seq.strength, ranks: seq.ranks };
    }
  }
  return null;
}

/**
 * Can `play` beat `tablePlay`?
 * - null table → leading, anything goes.
 * - Set on table → same-count higher-rank Set, OR any Super Six.
 * - Super Six on table → only a higher-strength Super Six.
 */
export function canBeat(play: ValidPlay, tablePlay: ValidPlay | null): boolean {
  if (tablePlay === null) return true;
  if (tablePlay.type === 'set') {
    if (play.type === 'super_six') return true;
    return play.type === 'set' && play.count === tablePlay.count && play.rankIndex > tablePlay.rankIndex;
  }
  // tablePlay is super_six
  return play.type === 'super_six' && play.strength > tablePlay.strength;
}

/**
 * Find all valid plays from `hand` that beat `tablePlay`.
 * Returns one representative play per distinct (type, count, rankIndex/strength).
 */
export function findValidPlays(hand: Card[], tablePlay: ValidPlay | null): ValidPlay[] {
  const results: ValidPlay[] = [];
  const groups = new Map<number, Card[]>();
  for (const c of hand) {
    const g = groups.get(c.rankIndex);
    if (g) g.push(c); else groups.set(c.rankIndex, [c]);
  }

  // All possible sets
  for (const [rankIndex, cards] of groups) {
    for (let count = 1; count <= cards.length; count++) {
      const sp: SetPlay = { type: 'set', cards: cards.slice(0, count), rankIndex, count };
      if (canBeat(sp, tablePlay)) results.push(sp);
    }
  }

  // All possible Super Sixes
  for (const seq of SUPER_SIX_SEQUENCES) {
    const [r0, r1, r2] = seq.ranks;
    const g0 = groups.get(r0), g1 = groups.get(r1), g2 = groups.get(r2);
    if (g0 && g0.length >= 2 && g1 && g1.length >= 2 && g2 && g2.length >= 2) {
      const ss: SuperSixPlay = {
        type: 'super_six',
        cards: [...g0.slice(0, 2), ...g1.slice(0, 2), ...g2.slice(0, 2)],
        strength: seq.strength,
        ranks: seq.ranks,
      };
      if (canBeat(ss, tablePlay)) results.push(ss);
    }
  }
  return results;
}

/** Human-readable description of a play. */
export function describePlay(play: ValidPlay): string {
  if (play.type === 'set') {
    const r = RANK_BY_INDEX[play.rankIndex];
    if (play.count === 1) return `a ${r}`;
    if (play.count === 2) return `a pair of ${r}s`;
    if (play.count === 3) return `a triple of ${r}s`;
    if (play.count === 4) return `a quad of ${r}s`;
    return `${play.count}× ${r}`;
  }
  return `Super Six ${play.ranks.map(r => RANK_BY_INDEX[r]).join('-')}`;
}
