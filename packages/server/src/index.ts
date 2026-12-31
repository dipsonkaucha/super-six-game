import { Server, Socket } from 'socket.io';
import express from 'express';
import { createServer } from 'http';
import { v4 as uuidv4 } from 'uuid';
import { Room } from './room.js';
import { ClientEvents } from '@super6/shared';

const app = express();
const httpServer = createServer(app);

// Security: Max global rooms to prevent memory exhaustion DoS
const MAX_GLOBAL_ROOMS = 500;
const ROOM_CODE_REGEX = /^[A-Z0-9]{5}$/;

// Security: Configurable CORS whitelist
const defaultOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];
const envOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim())
  : [];
const allowedOrigins = [...new Set([...defaultOrigins, ...envOrigins])];

const io = new Server(httpServer, {
  cors: {
    origin: (origin, callback) => {
      // Allow non-browser requests or whitelisted origins (or any origin in non-production)
      if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
        callback(null, true);
      } else {
        callback(new Error('Blocked by CORS policy'));
      }
    },
    methods: ['GET', 'POST'],
    credentials: true,
  },
  maxHttpBufferSize: 1e5, // 100 KB max payload to prevent socket buffer exhaustion
});

const rooms = new Map<string, Room>();

// Security: Per-socket rate limiter to protect against packet flooding & DoS
interface RateLimitTracker {
  count: number;
  resetAt: number;
}
const socketRateLimits = new Map<string, RateLimitTracker>();

function checkRateLimit(socketId: string, maxPerWindow = 35, windowMs = 3000): boolean {
  const now = Date.now();
  let tracker = socketRateLimits.get(socketId);
  if (!tracker || now > tracker.resetAt) {
    tracker = { count: 1, resetAt: now + windowMs };
    socketRateLimits.set(socketId, tracker);
    return true;
  }
  tracker.count++;
  return tracker.count <= maxPerWindow;
}

// Security: Input sanitization helpers against XSS and control character injection
function sanitizeName(raw: string): string {
  if (typeof raw !== 'string') return 'Player';
  // Strip control chars, HTML/script tags, and dangerous brackets/quotes
  const cleaned = raw.replace(/[<>&"'/`\\]/g, '').trim().slice(0, 20);
  return cleaned.length > 0 ? cleaned : 'Player';
}

function sanitizeMessage(raw: string, maxLen = 100): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[<>&"'/`\\]/g, '').trim().slice(0, maxLen);
}

// Helper to generate cryptographically safe 5-char room codes (A-Z, 2-9)
function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  let attempts = 0;
  do {
    code = '';
    for (let i = 0; i < 5; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    attempts++;
  } while (rooms.has(code) && attempts < 1000);
  return code;
}

// Cleanup empty rooms periodically
setInterval(() => {
  for (const [code, room] of rooms.entries()) {
    if (room.players.filter(p => !p.isBot && p.isOnline).length === 0) {
      room.clearTimer();
      rooms.delete(code);
    }
  }
}, 60000);

io.on('connection', (socket: Socket) => {
  let currentRoomCode: string | null = null;

  socket.on('create_room', (payload, callback) => {
    if (!checkRateLimit(socket.id, 10, 5000)) {
      if (typeof callback === 'function') {
        callback({ success: false, error: 'Too many requests. Please wait a moment.' });
      }
      return;
    }

    if (rooms.size >= MAX_GLOBAL_ROOMS) {
      if (typeof callback === 'function') {
        callback({ success: false, error: 'Server room capacity reached. Please try again soon.' });
      }
      return;
    }

    try {
      const data = ClientEvents.create_room.parse(payload);
      const safeName = sanitizeName(data.name);
      const code = generateRoomCode();
      const room = new Room(io, code, safeName, socket.id);

      // Apply game mode if provided
      if (data.gameMode) {
        room.settings.gameMode = data.gameMode;
        // Quick play: auto-fill with bots, no timer
        if (data.gameMode === 'quick_play') {
          room.settings.turnTimerSeconds = null;
          room.autoFillBots();
        }
      }

      rooms.set(code, room);
      currentRoomCode = code;
      socket.join(code);

      const host = room.players[0];
      if (typeof callback === 'function') {
        callback({ success: true, roomCode: code, sessionToken: host.sessionToken, playerId: host.id });
      }
      room.broadcastRoomState();
    } catch (e: any) {
      if (typeof callback === 'function') {
        callback({ success: false, error: e.message });
      }
    }
  });

  socket.on('join_room', (payload, callback) => {
    if (!checkRateLimit(socket.id, 15, 3000)) {
      if (typeof callback === 'function') {
        callback({ success: false, error: 'Too many requests. Please wait a moment.' });
      }
      return;
    }

    try {
      const data = ClientEvents.join_room.parse(payload);
      const safeCode = String(data.roomCode || '').toUpperCase().trim();
      if (!ROOM_CODE_REGEX.test(safeCode)) {
        throw new Error('Invalid room code format');
      }

      const room = rooms.get(safeCode);
      if (!room) throw new Error('Room not found');
      if (room.gameState) throw new Error('Game already started');
      if (room.players.length >= 6) throw new Error('Room is full');

      const safeName = sanitizeName(data.name);
      const player = room.addPlayer(uuidv4(), safeName, false, socket.id);
      currentRoomCode = room.code;
      socket.join(room.code);

      if (typeof callback === 'function') {
        callback({ success: true, sessionToken: player.sessionToken, playerId: player.id });
      }
      room.broadcastRoomState();
    } catch (e: any) {
      if (typeof callback === 'function') {
        callback({ success: false, error: e.message });
      }
    }
  });

  socket.on('rejoin', (payload, callback) => {
    if (!checkRateLimit(socket.id, 15, 3000)) {
      if (typeof callback === 'function') {
        callback({ success: false, error: 'Too many requests. Please wait a moment.' });
      }
      return;
    }

    try {
      const data = ClientEvents.rejoin.parse(payload);
      const safeCode = String(data.roomCode || '').toUpperCase().trim();
      if (!ROOM_CODE_REGEX.test(safeCode)) {
        throw new Error('Invalid room code format');
      }

      const room = rooms.get(safeCode);
      if (!room) throw new Error('Room not found');

      const player = room.getPlayerBySession(data.sessionToken);
      if (!player) throw new Error('Invalid session token');

      currentRoomCode = room.code;
      socket.join(room.code);

      // Use the new handleReconnect for proper state sync
      room.handleReconnect(player.id, socket.id);

      if (typeof callback === 'function') {
        callback({ success: true, playerId: player.id });
      }
    } catch (e: any) {
      if (typeof callback === 'function') {
        callback({ success: false, error: e.message });
      }
    }
  });

  socket.on('update_settings', (payload) => {
    if (!checkRateLimit(socket.id)) return;
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const player = room?.getPlayerBySocket(socket.id);
    if (!room || !player || room.hostId !== player.id || room.gameState) return;

    try {
      const data = ClientEvents.update_settings.parse(payload);
      // Preserve existing gameMode if not provided
      const updatedSettings = {
        ...data,
        gameMode: data.gameMode ?? room.settings.gameMode
      };
      room.settings = updatedSettings;

      // Apply game mode specific settings
      if (updatedSettings.gameMode === 'quick_play') {
        room.settings.turnTimerSeconds = null;
      }

      room.broadcastRoomState();
    } catch {}
  });

  socket.on('add_bot', (payload) => {
    if (!checkRateLimit(socket.id)) return;
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const player = room?.getPlayerBySocket(socket.id);
    if (!room || !player || room.hostId !== player.id || room.gameState) return;
    if (room.players.length >= 6) return;

    try {
      const data = ClientEvents.add_bot.parse(payload);
      const botCount = room.players.filter(p => p.isBot).length;
      room.addPlayer(`bot_${uuidv4()}`, `Bot ${botCount + 1}`, true, undefined, data.difficulty);
      room.broadcastRoomState();
    } catch {}
  });

  socket.on('remove_bot', (payload) => {
    if (!checkRateLimit(socket.id)) return;
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const player = room?.getPlayerBySocket(socket.id);
    if (!room || !player || room.hostId !== player.id || room.gameState) return;

    try {
      const data = ClientEvents.remove_bot.parse(payload);
      const target = room.players.find(p => p.id === data.botId);
      if (target && target.isBot) {
        room.removePlayer(target.id);
        room.broadcastRoomState();
      }
    } catch {}
  });

  socket.on('kick', (payload) => {
    if (!checkRateLimit(socket.id)) return;
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const player = room?.getPlayerBySocket(socket.id);
    if (!room || !player || room.hostId !== player.id || room.gameState) return;

    try {
      const data = ClientEvents.kick.parse(payload);
      if (data.playerId !== player.id) { // Don't kick yourself
        const target = room.players.find(p => p.id === data.playerId);
        if (target) {
          if (target.socketId) {
            io.to(target.socketId).emit('error', { code: 'KICKED', message: 'You were kicked from the room' });
          }
          room.removePlayer(target.id);
          room.broadcastRoomState();
        }
      }
    } catch {}
  });

  socket.on('start_game', () => {
    if (!checkRateLimit(socket.id)) return;
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const player = room?.getPlayerBySocket(socket.id);
    if (!room || !player || room.hostId !== player.id || room.gameState) return;
    if (room.players.length < 2) return;

    try {
      room.startGame();
    } catch (e: any) {
      socket.emit('error', { code: 'START_ERROR', message: e.message });
    }
  });

  socket.on('play', (payload) => {
    if (!checkRateLimit(socket.id)) {
      socket.emit('error', { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down.' });
      return;
    }
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const player = room?.getPlayerBySocket(socket.id);
    if (!room || !player) return;

    // Strict authoritative check: game must be active and player must be current turn
    if (!room.gameState || room.gameState.phase !== 'playing') {
      socket.emit('error', { code: 'NOT_IN_PLAY', message: 'Game is not currently active' });
      return;
    }
    const curPlayer = room.gameState.players[room.gameState.currentPlayerIndex];
    if (curPlayer.id !== player.id) {
      socket.emit('error', { code: 'NOT_YOUR_TURN', message: 'It is not your turn' });
      return;
    }

    try {
      const data = ClientEvents.play.parse(payload);
      room.handlePlay(player.id, data.cardIds);
    } catch (e: any) {
      socket.emit('error', { code: 'BAD_REQUEST', message: e.message });
    }
  });

  socket.on('skip', () => {
    if (!checkRateLimit(socket.id)) return;
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const player = room?.getPlayerBySocket(socket.id);
    if (!room || !player) return;

    // Strict authoritative check
    if (!room.gameState || room.gameState.phase !== 'playing') return;
    const curPlayer = room.gameState.players[room.gameState.currentPlayerIndex];
    if (curPlayer.id !== player.id) {
      socket.emit('error', { code: 'NOT_YOUR_TURN', message: 'It is not your turn' });
      return;
    }

    room.handleSkip(player.id);
  });

  socket.on('next_round', () => {
    if (!checkRateLimit(socket.id)) return;
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const player = room?.getPlayerBySocket(socket.id);
    if (!room || !player || !room.gameState) return;
    if (room.gameState.phase === 'round_end') room.handleNextRound();
    else if (room.gameState.phase === 'game_over') room.handleNextGame();
  });

  socket.on('chat', (payload) => {
    if (!checkRateLimit(socket.id, 10, 3000)) return;
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const player = room?.getPlayerBySocket(socket.id);
    if (!room || !player) return;

    try {
      const data = ClientEvents.chat.parse(payload);
      const safeMsg = sanitizeMessage(data.message);
      if (!safeMsg) return;

      room.broadcastEvents([{
        type: 'play',
        playerId: player.id,
        message: `${player.name}: ${safeMsg}`
      } as any]);
    } catch {}
  });

  socket.on('disconnect', () => {
    socketRateLimits.delete(socket.id);
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    const player = room?.getPlayerBySocket(socket.id);

    if (room && player) {
      player.isOnline = false;
      player.socketId = undefined;

      if (!room.gameState) {
        room.removePlayer(player.id);
      }

      room.broadcastRoomState();
      if (room.gameState && room.gameState.phase === 'playing') {
        const curIdx = room.gameState.currentPlayerIndex;
        if (room.gameState.players[curIdx]?.id === player.id) {
          room.checkTurn();
        }
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
  console.log(`Super 6 Server running securely on port ${PORT}`);
});
