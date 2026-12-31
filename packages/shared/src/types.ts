import type { RankName, Suit } from './constants.js';

export interface Card {
  readonly id: string;
  readonly rank: RankName;
  readonly suit: Suit;
  readonly rankIndex: number;
}

export interface SetPlay {
  readonly type: 'set';
  readonly cards: Card[];
  readonly rankIndex: number;
  readonly count: number;
}

export interface SuperSixPlay {
  readonly type: 'super_six';
  readonly cards: Card[];
  readonly strength: number;
  readonly ranks: readonly [number, number, number];
}

export type ValidPlay = SetPlay | SuperSixPlay;

export type BotDifficulty = 'easy' | 'medium' | 'hard';

export interface PlayerInit {
  id: string;
  name: string;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  seatIndex: number;
}

export interface PlayerState {
  id: string;
  name: string;
  hand: Card[];
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  isOut: boolean;
  finishPosition: number | null;
  seatIndex: number;
}

export interface RoundPlay {
  play: ValidPlay;
  playerId: string;
  timestamp: number;
}

export type GameMode = 'standard' | 'quick_play';

export interface GameConfig {
  numDecks: number;
  turnTimerSeconds: number | null;
  gameMode: GameMode;
}

export interface GameState {
  config: GameConfig;
  players: PlayerState[];
  currentPlayerIndex: number;
  roundPlays: RoundPlay[];
  lastPlay: ValidPlay | null;
  lastPlayerId: string | null;
  skippedSinceLastPlay: string[];
  finishOrder: string[];
  roundNumber: number;
  phase: 'playing' | 'round_end' | 'game_over';
  loserId: string | null;
  dealerIndex: number;
  leaderIndex: number;
}

export type GameEventType =
  | 'play' | 'skip' | 'auto_skip' | 'player_out'
  | 'round_end' | 'game_over' | 'new_round' | 'new_game';

export interface GameEvent {
  type: GameEventType;
  playerId?: string;
  message: string;
  play?: ValidPlay;
  finishPosition?: number;
}

export interface GameResult {
  state: GameState;
  events: GameEvent[];
}

export interface BotContext {
  selfId: string;
  players: ReadonlyArray<{
    id: string;
    cardCount: number;
    isOut: boolean;
    finishPosition: number | null;
  }>;
  roundPlays: ReadonlyArray<RoundPlay>;
  roundNumber: number;
  numDecks: number;
}

export type BotMove =
  | { action: 'play'; cardIds: string[] }
  | { action: 'skip' };
