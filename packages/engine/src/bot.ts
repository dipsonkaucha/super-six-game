import type { Card, ValidPlay, SetPlay, SuperSixPlay, BotContext, BotMove, BotDifficulty } from '@super6/shared';
import { findValidPlays } from './validation';

/**
 * Choose a bot move. Only uses publicly available information.
 * The returned BotMove is guaranteed to be legal (play beats table, or skip when allowed).
 */
export function chooseMove(
  hand: Card[], tablePlay: ValidPlay | null,
  context: BotContext, difficulty: BotDifficulty,
): BotMove {
  const valid = findValidPlays(hand, tablePlay);
  if (valid.length === 0) return { action: 'skip' };
  switch (difficulty) {
    case 'easy': return easyMove(tablePlay, valid);
    case 'medium': return mediumMove(hand, tablePlay, valid, context);
    case 'hard': return hardMove(hand, tablePlay, valid, context);
  }
}

// ── Utilities ────────────────────────────────────────────────────────

function byPower(a: ValidPlay, b: ValidPlay): number {
  if (a.type !== b.type) return a.type === 'set' ? -1 : 1;
  if (a.type === 'set' && b.type === 'set') return a.count - b.count || a.rankIndex - b.rankIndex;
  return (a as SuperSixPlay).strength - (b as SuperSixPlay).strength;
}
function sorted(ps: ValidPlay[]): ValidPlay[] { return [...ps].sort(byPower); }
function sets(ps: ValidPlay[]): SetPlay[] { return ps.filter((p): p is SetPlay => p.type === 'set'); }
function sixes(ps: ValidPlay[]): SuperSixPlay[] { return ps.filter((p): p is SuperSixPlay => p.type === 'super_six'); }
function oppClose(ctx: BotContext): boolean { return ctx.players.some(p => !p.isOut && p.id !== ctx.selfId && p.cardCount <= 3); }
function minOppCards(ctx: BotContext): number {
  const counts = ctx.players.filter(p => !p.isOut && p.id !== ctx.selfId).map(p => p.cardCount);
  return counts.length ? Math.min(...counts) : Infinity;
}
function groupByRank(hand: Card[]): Map<number, Card[]> {
  const m = new Map<number, Card[]>();
  for (const c of hand) { const g = m.get(c.rankIndex); if (g) g.push(c); else m.set(c.rankIndex, [c]); }
  return m;
}
function pick(play: ValidPlay): BotMove { return { action: 'play', cardIds: play.cards.map(c => c.id) }; }

// ── Easy ─────────────────────────────────────────────────────────────

function easyMove(tablePlay: ValidPlay | null, valid: ValidPlay[]): BotMove {
  const s = sorted(valid);
  if (tablePlay === null) {
    const singles = sets(s).filter(x => x.count === 1);
    return pick(singles.length ? singles[0] : s[0]);
  }
  if (Math.random() < 0.25) return { action: 'skip' };
  return pick(s[0]);
}

// ── Medium ───────────────────────────────────────────────────────────

function mediumMove(hand: Card[], tablePlay: ValidPlay | null, valid: ValidPlay[], ctx: BotContext): BotMove {
  const s = sorted(valid);
  const ss = sets(s), sx = sixes(s);

  if (tablePlay === null) {
    // Lead with lowest-rank full group
    const g = groupByRank(hand);
    const ranks = Array.from(g.entries()).sort((a, b) => a[0] - b[0]);
    for (const [ri, cards] of ranks) {
      return pick({ type: 'set', cards, rankIndex: ri, count: cards.length });
    }
  }

  // Super Six only when hand small or opponent close
  if (sx.length && (hand.length <= 8 || oppClose(ctx))) return pick(sx[0]);

  if (ss.length) {
    const conserve = hand.length > 6 && !oppClose(ctx);
    const preferred = conserve ? ss.filter(x => x.rankIndex < 11) : ss;
    return pick((preferred.length ? preferred : ss)[0]);
  }
  return { action: 'skip' };
}

// ── Hard ─────────────────────────────────────────────────────────────

function hardMove(hand: Card[], tablePlay: ValidPlay | null, valid: ValidPlay[], ctx: BotContext): BotMove {
  const s = sorted(valid);
  const ss = sets(s), sx = sixes(s);
  const g = groupByRank(hand);
  const mo = minOppCards(ctx);

  if (tablePlay === null) {
    // Lead with full groups, skip A/2 when hand large, preserve Super Six components
    const ranks = Array.from(g.entries()).sort((a, b) => a[0] - b[0]);
    for (const [ri, cards] of ranks) {
      if (hand.length > 6 && ri >= 11 && mo > 3) continue;
      if (sx.length && cards.length === 2 && hand.length > 8 &&
          sx.some(x => x.ranks.includes(ri))) continue;
      return pick({ type: 'set', cards, rankIndex: ri, count: cards.length });
    }
    return pick(s[0]);
  }

  // Must play Super Six to beat Super Six
  if (tablePlay.type === 'super_six' && sx.length) return pick(sx[0]);
  if (sx.length && (hand.length <= 8 || mo <= 3)) return pick(sx[0]);

  if (ss.length) {
    const conserve = hand.length > 6 && mo > 3;
    // Prefer full-group plays (don't break pairs)
    const full = ss.filter(x => { const avail = g.get(x.rankIndex); return avail && x.count === avail.length; });
    const pool = (full.length ? full : ss);
    const preferred = conserve ? pool.filter(x => x.rankIndex < 11) : pool;
    return pick((preferred.length ? preferred : pool)[0]);
  }
  return { action: 'skip' };
}
