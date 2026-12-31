import type { Card, ValidPlay, GameState, GameResult, GameEvent, PlayerInit, PlayerState, GameConfig, RoundPlay } from '@super6/shared';
import { LEADER_AFTER_LOSER_CLOCKWISE } from '@super6/shared';
import { createDeck, shuffleDeck, dealCards } from './deck.js';
import { validatePlay, canBeat, findValidPlays, describePlay } from './validation.js';

// ── Helpers ──────────────────────────────────────────────────────────

function cloneState(s: GameState): GameState { return structuredClone(s); }

export function getPlayerById(s: GameState, id: string): PlayerState {
  const p = s.players.find(x => x.id === id);
  if (!p) throw new Error(`Player not found: ${id}`);
  return p;
}

export function getActivePlayerCount(s: GameState): number {
  return s.players.filter(p => !p.isOut).length;
}

/** Next non-out player index clockwise after `afterIdx`. */
function nextActive(s: GameState, afterIdx: number): number {
  const n = s.players.length;
  for (let i = 1; i <= n; i++) {
    const idx = (afterIdx + i) % n;
    if (!s.players[idx].isOut) return idx;
  }
  throw new Error('No active players');
}

/**
 * Round is over when every active player *other than the last to play* has
 * skipped since that play.
 */
function isRoundOver(s: GameState): boolean {
  if (!s.lastPlayerId) return false;
  return s.players
    .filter(p => !p.isOut && p.id !== s.lastPlayerId)
    .every(p => s.skippedSinceLastPlay.includes(p.id));
}

/**
 * Advance the turn after a play/skip.
 * Handles chains of auto-skips and round-end detection.
 * Mutates `s` in place; returns generated events.
 */
function advanceTurn(s: GameState): GameEvent[] {
  const events: GameEvent[] = [];
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const idx = nextActive(s, s.currentPlayerIndex);
    s.currentPlayerIndex = idx;

    if (isRoundOver(s)) {
      const lastIdx = s.players.findIndex(p => p.id === s.lastPlayerId);
      s.leaderIndex = s.players[lastIdx].isOut ? nextActive(s, lastIdx) : lastIdx;
      s.currentPlayerIndex = s.leaderIndex;
      s.phase = 'round_end';
      events.push({ type: 'round_end', message: `Round over — ${s.players[s.leaderIndex].name} leads next` });
      break;
    }

    const p = s.players[idx];
    // Humans never auto-skip; they click Skip to keep their hand secret.
    // Bots still auto-skip when they have no valid play.
    if (p.isBot && findValidPlays(p.hand, s.lastPlay).length === 0) {
      s.skippedSinceLastPlay.push(p.id);
      events.push({ type: 'auto_skip', playerId: p.id, message: `${p.name}: no valid play — skipped` });
      continue;
    }
    break;
  }
  return events;
}

// ── Public API ───────────────────────────────────────────────────────

/** Create a brand-new game. Leader is chosen at random for the first game. */
export function createGame(players: PlayerInit[], config: GameConfig, rng: () => number = Math.random): GameState {
  if (players.length < 2 || players.length > 6) throw new Error(`Need 2-6 players, got ${players.length}`);
  if (![2, 3, 4].includes(config.numDecks)) throw new Error(`Decks must be 2/3/4, got ${config.numDecks}`);

  let actualRng = rng;

  const deck = shuffleDeck(createDeck(config.numDecks), actualRng);
  const leaderIndex = Math.floor(actualRng() * players.length);
  const hands = dealCards(deck, players.length, leaderIndex);

  const ps: PlayerState[] = players.map((p, i) => ({
    id: p.id, name: p.name, hand: hands[i],
    isBot: p.isBot, botDifficulty: p.botDifficulty,
    isOut: false, finishPosition: null, seatIndex: p.seatIndex,
  }));

  return {
    config, players: ps,
    currentPlayerIndex: leaderIndex,
    roundPlays: [], lastPlay: null, lastPlayerId: null,
    skippedSinceLastPlay: [], finishOrder: [],
    roundNumber: 1, phase: 'playing',
    loserId: null,
    dealerIndex: (leaderIndex - 1 + players.length) % players.length,
    leaderIndex,
  };
}

/** Execute a play. Validates turn, hand, legality, and beating. */
export function makePlay(state: GameState, playerId: string, cardIds: string[]): GameResult {
  const s = cloneState(state);
  const events: GameEvent[] = [];
  const cur = s.players[s.currentPlayerIndex];

  if (cur.id !== playerId) throw new Error(`Not your turn`);
  if (s.phase !== 'playing') throw new Error(`Cannot play in phase ${s.phase}`);
  if (new Set(cardIds).size !== cardIds.length) throw new Error('Duplicate card IDs');

  // Locate cards in hand
  const played: Card[] = [];
  for (const cid of cardIds) {
    const c = cur.hand.find(x => x.id === cid);
    if (!c) throw new Error(`Card not in hand: ${cid}`);
    played.push(c);
  }

  const play = validatePlay(played);
  if (!play) throw new Error('Invalid play');
  if (!canBeat(play, s.lastPlay)) throw new Error('Does not beat the table');

  // Commit
  const usedIds = new Set(cardIds);
  cur.hand = cur.hand.filter(c => !usedIds.has(c.id));
  s.roundPlays.push({ play, playerId, timestamp: Date.now() });
  s.lastPlay = play;
  s.lastPlayerId = playerId;
  s.skippedSinceLastPlay = [];
  events.push({ type: 'play', playerId, message: `${cur.name} played ${describePlay(play)}`, play });

  // Out?
  if (cur.hand.length === 0) {
    cur.isOut = true;
    s.finishOrder.push(playerId);
    cur.finishPosition = s.finishOrder.length;
    events.push({ type: 'player_out', playerId, message: `${cur.name} is out (#${cur.finishPosition})`, finishPosition: cur.finishPosition });

    const active = s.players.filter(p => !p.isOut);
    if (active.length === 1) {
      const loser = active[0];
      s.loserId = loser.id;
      s.finishOrder.push(loser.id);
      loser.finishPosition = s.finishOrder.length;
      s.phase = 'game_over';
      events.push({ type: 'game_over', playerId: loser.id, message: `Game over! ${loser.name} is the loser.` });
      return { state: s, events };
    }
  }

  events.push(...advanceTurn(s));
  return { state: s, events };
}

/** Skip the current turn. Cannot skip when leading (table empty). */
export function skipTurn(state: GameState, playerId: string): GameResult {
  const s = cloneState(state);
  const cur = s.players[s.currentPlayerIndex];
  if (cur.id !== playerId) throw new Error('Not your turn');
  if (s.phase !== 'playing') throw new Error(`Cannot skip in phase ${s.phase}`);
  if (s.lastPlay === null) throw new Error('Cannot skip when leading');

  s.skippedSinceLastPlay.push(playerId);
  const events: GameEvent[] = [{ type: 'skip', playerId, message: `${cur.name} skipped` }];
  events.push(...advanceTurn(s));
  return { state: s, events };
}

/** Begin the next round after a round_end. */
export function startNewRound(state: GameState): GameResult {
  if (state.phase !== 'round_end') throw new Error('Not in round_end phase');
  const s = cloneState(state);
  s.roundPlays = [];
  s.lastPlay = null;
  s.lastPlayerId = null;
  s.skippedSinceLastPlay = [];
  s.roundNumber++;
  s.currentPlayerIndex = s.leaderIndex;
  s.phase = 'playing';
  return { state: s, events: [{ type: 'new_round', playerId: s.players[s.leaderIndex].id, message: `Round ${s.roundNumber} — ${s.players[s.leaderIndex].name} leads` }] };
}

/** Start a fresh game after game_over. Loser deals; next player clockwise leads. */
export function startNewGame(state: GameState, rng: () => number = Math.random): GameResult {
  if (state.phase !== 'game_over' || !state.loserId) throw new Error('Not in game_over');
  const loserIdx = state.players.findIndex(p => p.id === state.loserId);
  const n = state.players.length;
  const dealerIdx = loserIdx;
  const leaderIdx = LEADER_AFTER_LOSER_CLOCKWISE ? (loserIdx + 1) % n : (loserIdx - 1 + n) % n;

  const deck = shuffleDeck(createDeck(state.config.numDecks), rng);
  const hands = dealCards(deck, n, leaderIdx);

  const s: GameState = {
    config: state.config,
    players: state.players.map((p, i) => ({
      id: p.id, name: p.name, hand: hands[i],
      isBot: p.isBot, botDifficulty: p.botDifficulty,
      isOut: false, finishPosition: null, seatIndex: p.seatIndex,
    })),
    currentPlayerIndex: leaderIdx,
    roundPlays: [], lastPlay: null, lastPlayerId: null,
    skippedSinceLastPlay: [], finishOrder: [],
    roundNumber: 1, phase: 'playing',
    loserId: null, dealerIndex: dealerIdx, leaderIndex: leaderIdx,
  };

  return { state: s, events: [{ type: 'new_game', message: `New game started — ${s.players[s.leaderIndex].name} leads` }] };
}
