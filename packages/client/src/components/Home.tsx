import React, { useState, useEffect } from 'react';
import { useSocket } from '../SocketContext';
import { isSoundEnabled, toggleSound } from '../utils/audio';
import { Volume2, VolumeX, BookOpen } from 'lucide-react';
import RulesModal from './RulesModal';
import GameModeSelector from './GameModeSelector';
import type { JoinResponse } from '@super6/shared';

export default function Home() {
  const { socket, connected, setPlayerId, setSessionToken } = useSocket();
  const [name, setName] = useState(localStorage.getItem('super6_name') || '');
  const [roomCode, setRoomCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [soundOn, setSoundOn] = useState(isSoundEnabled());
  const [showRules, setShowRules] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code) setRoomCode(code.toUpperCase());
  }, []);

  const handleSoundToggle = () => setSoundOn(toggleSound());

  const [gameMode, setGameMode] = useState<'standard' | 'quick_play'>('standard');

  const handleCreate = () => {
    if (!name.trim()) return;
    setLoading(true);
    localStorage.setItem('super6_name', name);
    socket.emit('create_room', { name, gameMode }, (res: JoinResponse) => {
      setLoading(false);
      if (res.success) {
        setSessionToken(res.sessionToken ?? null);
        setPlayerId(res.playerId ?? null);
        if (res.roomCode) {
          localStorage.setItem('super6_lastRoom', res.roomCode);
          window.history.replaceState(null, '', `?room=${res.roomCode}`);
        }
      } else { alert(res.error ?? 'Unknown error'); }
    });
  };

  const handleJoin = () => {
    if (!name.trim() || roomCode.length !== 5) return;
    setLoading(true);
    localStorage.setItem('super6_name', name);
    socket.emit('join_room', { name, roomCode: roomCode.toUpperCase() }, (res: JoinResponse) => {
      setLoading(false);
      if (res.success) {
        setSessionToken(res.sessionToken ?? null);
        setPlayerId(res.playerId ?? null);
        localStorage.setItem('super6_lastRoom', roomCode.toUpperCase());
        window.history.replaceState(null, '', `?room=${roomCode.toUpperCase()}`);
      } else { alert(res.error ?? 'Unknown error'); }
    });
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 w-full max-w-md min-h-0 overflow-y-auto relative">
      {/* Top right utility bar (positioned next to ThemeToggle) */}
      <div className="fixed top-4 right-36 z-40 flex items-center gap-2">
        <button
          onClick={() => setShowRules(true)}
          className="p-2 rounded-lg bg-[var(--surface)] border border-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-all"
          title="Rulebook"
        >
          <BookOpen size={16} />
        </button>
        <button
          onClick={handleSoundToggle}
          className="p-2 rounded-lg bg-[var(--surface)] border border-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-all"
          title="Sound"
        >
          {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
      </div>

      <RulesModal open={showRules} onClose={() => setShowRules(false)} />

      {/* Header */}
      <div className="mb-8 text-center">
        <div className="flex justify-center gap-3 mb-3 text-3xl select-none">
          <span className="text-[var(--suit-spade)] drop-shadow-[0_2px_12px_rgba(0,229,255,0.4)] font-bold">S</span>
          <span className="text-[var(--suit-heart)] drop-shadow-[0_2px_12px_rgba(255,43,85,0.4)] font-bold">6</span>
          <span className="text-[var(--suit-club)] drop-shadow-[0_2px_12px_rgba(0,229,255,0.4)] font-bold">S</span>
          <span className="text-[var(--suit-diamond)] drop-shadow-[0_2px_12px_rgba(255,43,85,0.4)] font-bold">6</span>
        </div>
        <h1 className="text-5xl sm:text-6xl font-black tracking-tighter text-white uppercase select-none leading-none">
          SUPER <span className="text-gradient-cyan">6</span>
        </h1>
        <p className="text-xs font-semibold tracking-widest uppercase text-[var(--text-muted)] mt-2">Real-Time Multiplayer Card Game</p>
      </div>

      {/* Form Card */}
      <div className="w-full panel panel--elevated p-6 space-y-5">
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">Display Name</label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value.slice(0, 20))}
            className="input"
            placeholder="Enter your name"
            maxLength={20}
          />
        </div>

        <GameModeSelector selectedMode={gameMode} onModeChange={setGameMode} disabled={loading || !connected} />

        <button
          onClick={handleCreate}
          disabled={!name.trim() || !connected || loading}
          className="btn btn--primary btn--lg w-full"
        >
          Create Room
        </button>

        <div className="relative flex items-center justify-center my-2">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[var(--border-dim)]" />
          </div>
          <span className="relative bg-[var(--ink)] px-3 text-[11px] font-bold text-[var(--text-dim)] uppercase tracking-widest">
            or join room
          </span>
        </div>

        <div>
          <input
            type="text"
            value={roomCode}
            onChange={e => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 5))}
            className="input text-center text-xl tracking-[0.3em] font-mono font-bold text-[var(--cyan)] placeholder-[var(--text-dim)] uppercase"
            placeholder="ABCDE"
            maxLength={5}
          />
          <button
            onClick={handleJoin}
            disabled={!name.trim() || roomCode.length !== 5 || !connected || loading}
            className="btn btn--secondary btn--lg w-full mt-3"
          >
            Join Room
          </button>
        </div>
      </div>

      {!connected && (
        <p className="mt-5 text-xs text-[var(--text-dim)]">Connecting to server...</p>
      )}
    </div>
  );
}
