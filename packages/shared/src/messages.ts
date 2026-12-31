import { z } from 'zod';

export const PlayMsgSchema = z.object({
  cardIds: z.array(z.string()).min(1),
});
export type PlayMsg = z.infer<typeof PlayMsgSchema>;

export const UpdateSettingsSchema = z.object({
  numDecks: z.union([z.literal(2), z.literal(3), z.literal(4)]),
  turnTimerSeconds: z.number().nullable(),
});

export const JoinRoomSchema = z.object({
  roomCode: z.string().length(5),
  name: z.string().min(1).max(20),
});

export const RejoinRoomSchema = z.object({
  roomCode: z.string().length(5),
  sessionToken: z.string(),
});

export const AddBotSchema = z.object({
  difficulty: z.enum(['easy', 'medium', 'hard']),
});

export const RemoveBotSchema = z.object({
  botId: z.string(),
});

export const KickPlayerSchema = z.object({
  playerId: z.string(),
});

// Client -> Server events
export const ClientEvents = {
  create_room: z.object({
    name: z.string().min(1).max(20),
    gameMode: z.enum(['standard', 'quick_play']).optional()
  }),
  join_room: JoinRoomSchema,
  rejoin: RejoinRoomSchema,
  update_settings: UpdateSettingsSchema.extend({
    gameMode: z.enum(['standard', 'quick_play']).optional()
  }),
  add_bot: AddBotSchema,
  remove_bot: RemoveBotSchema,
  kick: KickPlayerSchema,
  start_game: z.object({}),
  play: PlayMsgSchema,
  skip: z.object({}),
  next_round: z.object({}),
  chat: z.object({ message: z.string().max(100) }),
};

// Types for Client -> Server
export type CreateRoomRequest = z.infer<typeof ClientEvents.create_room>;
export type JoinRoomRequest = z.infer<typeof ClientEvents.join_room>;
export type RejoinRoomRequest = z.infer<typeof ClientEvents.rejoin>;
export type UpdateSettingsRequest = z.infer<typeof ClientEvents.update_settings>;
export type AddBotRequest = z.infer<typeof ClientEvents.add_bot>;
export type RemoveBotRequest = z.infer<typeof ClientEvents.remove_bot>;
export type KickPlayerRequest = z.infer<typeof ClientEvents.kick>;
export type ChatRequest = z.infer<typeof ClientEvents.chat>;

// Types for Server -> Client 
// We define these manually since they include complex GameState objects from types.ts
import type { GameState, PlayerState, GameEvent } from './types.js';

export interface RoomStatePayload {
  roomCode: string;
  hostId: string;
  players: Array<{
    id: string;
    name: string;
    isBot: boolean;
    botDifficulty?: 'easy' | 'medium' | 'hard';
    isOnline: boolean;
  }>;
  settings: {
    numDecks: number;
    turnTimerSeconds: number | null;
    gameMode: 'standard' | 'quick_play';
  };
  hasStarted: boolean;
}

/**
 * Masked version of GameState for a specific client.
 * Opponent hands are hidden, only card counts are shown.
 */
export interface MaskedPlayerState extends Omit<PlayerState, 'hand'> {
  hand?: PlayerState['hand']; // Present for self, omitted for others
  cardCount: number;
}

export interface MaskedGameState extends Omit<GameState, 'players'> {
  players: MaskedPlayerState[];
  timerDeadline?: number | null; // Unix timestamp when turn expires
}

export interface ErrorPayload {
  code: string;
  message: string;
}

/** Typed acknowledgement for create_room and join_room (server → client). */
export interface JoinResponse {
  success: boolean;
  roomCode?: string;
  sessionToken?: string;
  playerId?: string;
  error?: string;
}

/** Typed acknowledgement for rejoin (server → client). */
export interface RejoinResponse {
  success: boolean;
  playerId?: string;
  error?: string;
}
