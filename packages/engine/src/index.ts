// Core
export { createDeck, shuffleDeck, dealCards, sortHand } from './deck.js';
export { validatePlay, canBeat, findValidPlays, describePlay } from './validation.js';
export { createGame, makePlay, skipTurn, startNewRound, startNewGame, getPlayerById, getActivePlayerCount } from './game.js';
export { chooseMove, createBotMemory, getRandomPersonality, type BotMemory, type BotPersonality } from './bot.js';

// Re-export shared types
export type {
  Card, ValidPlay, SetPlay, SuperSixPlay,
  GameState, GameResult, GameEvent, GameEventType,
  PlayerInit, PlayerState, GameConfig, RoundPlay,
  BotContext, BotMove, BotDifficulty,
} from '@super6/shared';
export {
  RANKS, RANK_INDEX, RANK_BY_INDEX, SUITS,
  SUPER_SIX_SEQUENCES, SUPER_SIX_SIZE, LEADER_AFTER_LOSER_CLOCKWISE,
} from '@super6/shared';
