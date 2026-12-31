import { createContext, useContext, useEffect, useState, useCallback, useRef, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import type { RoomStatePayload, MaskedGameState, GameEvent, RejoinResponse } from '@super6/shared';

const URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;
export const socket: Socket = io(URL, {
  autoConnect: false,
  path: '/socket.io',
})

interface SocketContextState {
  socket: Socket;
  connected: boolean;
  roomState: RoomStatePayload | null;
  gameState: MaskedGameState | null;
  events: GameEvent[];
  playerId: string | null;
  sessionToken: string | null;
  setPlayerId: (id: string | null) => void;
  setSessionToken: (token: string | null) => void;
  error: string | null;
  clearError: () => void;
}

const SocketContext = createContext<SocketContextState | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [roomState, setRoomState] = useState<RoomStatePayload | null>(null);
  const [gameState, setGameState] = useState<MaskedGameState | null>(null);
  const [events, setEvents] = useState<GameEvent[]>([]);
  const [playerId, setPlayerId] = useState<string | null>(localStorage.getItem('super6_playerId'));
  const [sessionToken, setSessionToken] = useState<string | null>(localStorage.getItem('super6_sessionToken'));
  const [error, setError] = useState<string | null>(null);

  // Use refs to avoid stale closures in socket handlers
  const sessionTokenRef = useRef(sessionToken);
  const roomStateRef = useRef(roomState);
  const wasInRoomRef = useRef(false);
  sessionTokenRef.current = sessionToken;
  roomStateRef.current = roomState;

  useEffect(() => {
    socket.connect();

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('room_state', (payload: RoomStatePayload) => {
      setRoomState(payload);
      wasInRoomRef.current = true;
    });

    socket.on('game_state', (payload: MaskedGameState) => {
      setGameState(payload);
    });

    socket.on('event', (event: GameEvent) => {
      setEvents(prev => {
        const next = [...prev, event];
        return next.length > 50 ? next.slice(-50) : next;
      });
    });

    socket.on('error', (err: { code: string; message: string }) => {
      setError(err.message);
      if (err.code === 'KICKED') {
        setRoomState(null);
        setGameState(null);
        setSessionToken(null);
        wasInRoomRef.current = false;
        localStorage.removeItem('super6_sessionToken');
        localStorage.removeItem('super6_playerId');
        localStorage.removeItem('super6_lastRoom');
      }
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('room_state');
      socket.off('game_state');
      socket.off('event');
      socket.off('error');
    };
  }, []);

  // Save session info to localStorage
  useEffect(() => {
    if (sessionToken) localStorage.setItem('super6_sessionToken', sessionToken);
    else localStorage.removeItem('super6_sessionToken');
    if (playerId) localStorage.setItem('super6_playerId', playerId);
    else localStorage.removeItem('super6_playerId');
  }, [sessionToken, playerId]);

  // Auto-rejoin on connect if we have saved session data
  useEffect(() => {
    if (!connected) return;
    const savedRoom = localStorage.getItem('super6_lastRoom');
    const savedToken = sessionTokenRef.current;
    if (savedToken && savedRoom && wasInRoomRef.current) {
      socket.emit('rejoin', { roomCode: savedRoom, sessionToken: savedToken }, (res: RejoinResponse) => {
        if (!res.success) {
          setSessionToken(null);
          setPlayerId(null);
          wasInRoomRef.current = false;
          localStorage.removeItem('super6_sessionToken');
          localStorage.removeItem('super6_playerId');
          localStorage.removeItem('super6_lastRoom');
        } else {
          setPlayerId(res.playerId ?? null);
        }
      });
    }
  }, [connected]);

  const clearError = useCallback(() => setError(null), []);

  return (
    <SocketContext.Provider value={{
      socket, connected, roomState, gameState, events,
      playerId, sessionToken, setPlayerId, setSessionToken,
      error, clearError,
    }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within SocketProvider');
  return ctx;
}
