import type { Card, ValidPlay, SetPlay, SuperSixPlay, BotContext, BotMove, BotDifficulty, RoundPlay } from '@super6/shared';
import { findValidPlays } from './validation.js';

/** Bot personality types */
export type BotPersonality = 'aggressive' | 'defensive' | 'balanced' | 'opportunistic' | 'super_six_hunter';

/** Enhanced bot state with card counting and opponent modeling */
export interface BotMemory {
  /** Cards seen played this game (rankIndex -> count) */
  playedCards: Map<number, number>;
  /** Opponent tendencies: playerId -> { avgPlaySize, superSixFreq, skipRate, leadRankPref } */
  opponentModels: Map<string, OpponentModel>;
  /** Super Six sequences seen this game */
  superSixesSeen: number[];
  /** Round number when memory was last updated */
  lastRound: number;
}

export interface OpponentModel {
  totalPlays: number;
  totalCardsPlayed: number;
  superSixCount: number;
  skipCount: number;
  leadRanks: number[];
  avgPlaySize: number;
  superSixFrequency: number;
  skipRate: number;
}

/**
 * Choose a bot move with enhanced intelligence.
 * Only uses publicly available information.
 */
export function chooseMove(
  hand: Card[], tablePlay: ValidPlay | null,
  context: BotContext, difficulty: BotDifficulty,
  memory?: BotMemory,
  personality?: BotPersonality,
): BotMove {
  const valid = findValidPlays(hand, tablePlay);
  if (valid.length === 0) return { action: 'skip' };

  // Update memory with observed plays
  if (memory) updateMemory(memory, context);

  switch (difficulty) {
    case 'easy': return easyMove(tablePlay, valid, memory, personality);
    case 'medium': return mediumMove(hand, tablePlay, valid, context, memory, personality);
    case 'hard': return hardMove(hand, tablePlay, valid, context, memory, personality);
  }
}

/** Create a fresh bot memory */
export function createBotMemory(): BotMemory {
  return {
    playedCards: new Map(),
    opponentModels: new Map(),
    superSixesSeen: [],
    lastRound: 0,
  };
}

/** Get a random personality for a bot */
export function getRandomPersonality(): BotPersonality {
  const personalities: BotPersonality[] = [
    'aggressive', 'defensive', 'balanced', 'opportunistic', 'super_six_hunter'
  ];
  return personalities[Math.floor(Math.random() * personalities.length)];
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

/** Update bot memory with observed round plays */
function updateMemory(memory: BotMemory, context: BotContext): void {
  // Only update on new rounds
  if (context.roundNumber === memory.lastRound) return;
  memory.lastRound = context.roundNumber;

  for (const rp of context.roundPlays) {
    const { play, playerId } = rp;

    // Track played cards for card counting
    for (const card of play.cards) {
      const count = memory.playedCards.get(card.rankIndex) || 0;
      memory.playedCards.set(card.rankIndex, count + play.cards.length);
    }

    // Track Super Six sequences seen
    if (play.type === 'super_six') {
      memory.superSixesSeen.push((play as SuperSixPlay).strength);
    }

    // Update opponent model
    let model = memory.opponentModels.get(playerId);
    if (!model) {
      model = { totalPlays: 0, totalCardsPlayed: 0, superSixCount: 0, skipCount: 0, leadRanks: [], avgPlaySize: 0, superSixFrequency: 0, skipRate: 0 };
      memory.opponentModels.set(playerId, model);
    }
    model.totalPlays++;
    model.totalCardsPlayed += play.cards.length;
    if (play.type === 'super_six') model.superSixCount++;
    model.avgPlaySize = model.totalCardsPlayed / model.totalPlays;
    model.superSixFrequency = model.superSixCount / model.totalPlays;
  }
}

/** Estimate remaining cards of a rank in the game */
function estimateRemainingRank(memory: BotMemory | undefined, rankIndex: number, numDecks: number = 2): number {
  if (!memory) return numDecks * 4; // 4 suits per deck
  const played = memory.playedCards.get(rankIndex) || 0;
  return Math.max(0, numDecks * 4 - played);
}

/** Check if we have components for a Super Six */
function hasSuperSixComponents(hand: Card[], memory?: BotMemory): { canMake: boolean; ranks: number[]; missing: number[] } {
  const g = groupByRank(hand);
  const pairs = Array.from(g.entries()).filter(([_, cards]) => cards.length >= 2).map(([ri]) => ri);

  // Check all possible 3-consecutive combinations
  const sequences = [
    [0,1,2], [1,2,3], [2,3,4], [3,4,5], [4,5,6], [5,6,7], [6,7,8], [7,8,9], [8,9,10], [9,10,11],
    [11,0,1], [10,11,0]  // wrap-around: A-2-3 and K-A-2
  ];

  for (const seq of sequences) {
    const haveAll = seq.every(ri => pairs.includes(ri));
    if (haveAll) return { canMake: true, ranks: seq, missing: [] };

    // Check if we're close (have 2 of 3 pairs)
    const haveCount = seq.filter(ri => pairs.includes(ri)).length;
    if (haveCount === 2) {
      const missing = seq.filter(ri => !pairs.includes(ri));
      return { canMake: false, ranks: seq, missing };
    }
  }
  return { canMake: false, ranks: [], missing: [] };
}

// ── Easy ─────────────────────────────────────────────────────────────

function easyMove(tablePlay: ValidPlay | null, valid: ValidPlay[], memory?: BotMemory, personality?: BotPersonality): BotMove {
  const s = sorted(valid);
  if (tablePlay === null) {
    const singles = sets(s).filter(x => x.count === 1);
    return pick(singles.length ? singles[0] : s[0]);
  }
  if (Math.random() < 0.3) return { action: 'skip' };
  // Personality tweak: aggressive plays higher, defensive plays lower
  if (personality === 'aggressive') return pick(s[s.length - 1]);
  if (personality === 'defensive') return pick(s[0]);
  return pick(s[0]);
}

// ── Medium ───────────────────────────────────────────────────────────

function mediumMove(hand: Card[], tablePlay: ValidPlay | null, valid: ValidPlay[], ctx: BotContext, memory?: BotMemory, personality?: BotPersonality): BotMove {
  const s = sorted(valid);
  const ss = sets(s), sx = sixes(s);
  const g = groupByRank(hand);
  const mo = minOppCards(ctx);

  if (tablePlay === null) {
    // Lead with lowest-rank full group, but consider personality
    const ranks = Array.from(g.entries()).sort((a, b) => a[0] - b[0]);
    for (const [ri, cards] of ranks) {
      // Aggressive: lead with higher cards when hand is small
      if (personality === 'aggressive' && hand.length <= 6 && ri >= 8) continue;
      // Super Six hunter: preserve pairs for Super Six
      if (personality === 'super_six_hunter' && sx.length && cards.length === 2 && sx.some(x => x.ranks.includes(ri))) continue;
      return pick({ type: 'set', cards, rankIndex: ri, count: cards.length });
    }
  }

  // Super Six: use when hand small, opponent close, or we're a hunter
  if (sx.length && (hand.length <= 8 || mo <= 3 || personality === 'super_six_hunter')) return pick(sx[0]);

  if (ss.length) {
    const conserve = hand.length > 6 && mo > 3 && personality !== 'aggressive';
    let preferred = ss;
    if (conserve) preferred = ss.filter(x => x.rankIndex < 11);
    if (personality === 'aggressive') preferred = ss.filter(x => x.rankIndex >= 8);
    if (personality === 'defensive') preferred = ss.filter(x => x.rankIndex < 8);
    return pick((preferred.length ? preferred : ss)[0]);
  }
  return { action: 'skip' };
}

// ── Hard ─────────────────────────────────────────────────────────────

function hardMove(hand: Card[], tablePlay: ValidPlay | null, valid: ValidPlay[], ctx: BotContext, memory?: BotMemory, personality?: BotPersonality): BotMove {
  const s = sorted(valid);
  const ss = sets(s), sx = sixes(s);
  const g = groupByRank(hand);
  const mo = minOppCards(ctx);
  const superSixInfo = hasSuperSixComponents(hand, memory);

  if (tablePlay === null) {
    // Smart leading: consider endgame, Super Six potential, opponent models
    const ranks = Array.from(g.entries()).sort((a, b) => a[0] - b[0]);

    for (const [ri, cards] of ranks) {
      // Skip A/2 when hand large and no opponent close
      if (hand.length > 6 && ri >= 11 && mo > 3) continue;

      // Preserve Super Six components if we're close to making one
      if (superSixInfo.canMake && cards.length === 2 && superSixInfo.missing.length > 0) {
        if (superSixInfo.ranks.includes(ri)) continue;
      }

      // If we have a Super Six ready, consider leading with it if hand is very small
      if (superSixInfo.canMake && hand.length <= 6) {
        return pick(sx[0]);
      }

      // Aggressive: lead high when hand small
      if (personality === 'aggressive' && hand.length <= 5 && ri < 8) continue;
      // Defensive: lead low
      if (personality === 'defensive' && ri >= 8) continue;

      return pick({ type: 'set', cards, rankIndex: ri, count: cards.length });
    }
    return pick(s[0]);
  }

  // Must play Super Six to beat Super Six
  if (tablePlay.type === 'super_six' && sx.length) return pick(sx[0]);

  // Play Super Six strategically
  if (sx.length) {
    // Always play if we can win the round or opponent is close
    if (hand.length <= 8 || mo <= 3) return pick(sx[0]);
    // Super Six hunter plays them more often
    if (personality === 'super_six_hunter' && hand.length <= 10) return pick(sx[0]);
    // If we have multiple, play the lowest that beats the table
    if (sx.length > 1 && tablePlay.type !== 'super_six') {
      const beating = sx.filter(x => x.strength > (tablePlay as any).strength || tablePlay.type === 'set');
      if (beating.length) return pick(beating[0]);
    }
  }

  if (ss.length) {
    const conserve = hand.length > 6 && mo > 3 && personality !== 'aggressive';

    // Prefer full-group plays (don't break pairs)
    const full = ss.filter(x => { const avail = g.get(x.rankIndex); return avail && x.count === avail.length; });
    const pool = (full.length ? full : ss);

    // Personality modifications
    let preferred = pool;
    if (conserve) preferred = pool.filter(x => x.rankIndex < 11);
    if (personality === 'aggressive') preferred = pool.filter(x => x.rankIndex >= 8);
    if (personality === 'defensive') preferred = pool.filter(x => x.rankIndex < 8);
    if (personality === 'opportunistic') {
      // Look for plays that use ranks opponents have shown weakness in
      const oppModels = memory?.opponentModels || new Map();
      const weakRanks = new Set<number>();
      for (const model of oppModels.values()) {
        if (model.superSixFrequency > 0.3) {
          // Opponent plays Super Six often - avoid giving them pairs
          for (let i = 0; i <= 11; i++) {
            const remaining = estimateRemainingRank(memory, i, 2);
            if (remaining <= 2) weakRanks.add(i);
          }
        }
      }
      if (weakRanks.size > 0) {
        preferred = pool.filter(x => weakRanks.has(x.rankIndex));
      }
    }

    return pick((preferred.length ? preferred : pool)[0]);
  }
  return { action: 'skip' };
}
