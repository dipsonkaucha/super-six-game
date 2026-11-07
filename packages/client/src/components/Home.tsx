import React, { useState, useEffect } from 'react';
import { useSocket } from '../SocketContext';
import { isSoundEnabled, toggleSound } from '../utils/audio';
import { Volume2, VolumeX, BookOpen } from 'lucide-react';
import RulesModal from './RulesModal';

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

  const handleCreate = () => {
    if (!name.trim()) return;
    setLoading(true);
    localStorage.setItem('super6_name', name);
    socket.emit('create_room', { name }, (res: any) => {
      setLoading(false);
      if (res.success) {
        setSessionToken(res.sessionToken);
        setPlayerId(res.playerId);
        localStorage.setItem('super6_lastRoom', res.roomCode);
        window.history.replaceState(null, '', `?room=${res.roomCode}`);
      } else { alert(res.error); }
    });
  };

  const handleJoin = () => {
    if (!name.trim() || roomCode.length !== 5) return;
    setLoading(true);
    localStorage.setItem('super6_name', name);
    socket.emit('join_room', { name, roomCode: roomCode.toUpperCase() }, (res: any) => {
      setLoading(false);
      if (res.success) {
        setSessionToken(res.sessionToken);
        setPlayerId(res.playerId);
        localStorage.setItem('super6_lastRoom', roomCode.toUpperCase());
        window.history.replaceState(null, '', `?room=${roomCode.toUpperCase()}`);
      } else { alert(res.error); }
    });
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 w-full max-w-md min-h-0 overflow-y-auto relative">
      {/* Top right utility bar */}
      <div className="absolute top-4 right-4 flex items-center gap-1.5">
        <button
          onClick={() => setShowRules(true)}
          className="p-2 rounded-md bg-[#161b22] hover:bg-[#21262d] border border-[#30363d] text-[#c9d1d9] hover:text-white transition"
          title="Rulebook"
        >
          <BookOpen size={18} />
        </button>
        <button
          onClick={handleSoundToggle}
          className="p-2 rounded-md bg-[#161b22] hover:bg-[#21262d] border border-[#30363d] text-[#c9d1d9] hover:text-white transition"
          title="Sound"
        >
          {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      </div>

      <RulesModal open={showRules} onClose={() => setShowRules(false)} />

      {/* Header */}
      <div className="mb-6 text-center">
        <div className="flex justify-center gap-2.5 mb-2.5 text-2xl select-none">
          <span className="text-[#38bdf8] drop-shadow-[0_2px_8px_rgba(56,189,248,0.3)]">♠</span>
          <span className="text-[#f43f5e] drop-shadow-[0_2px_8px_rgba(244,63,94,0.3)]">♥</span>
          <span className="text-[#38bdf8] drop-shadow-[0_2px_8px_rgba(56,189,248,0.3)]">♣</span>
          <span className="text-[#f43f5e] drop-shadow-[0_2px_8px_rgba(244,63,94,0.3)]">♦</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-white uppercase select-none">
          SUPER <span className="text-[#10b981]">6</span>
        </h1>
        <p className="text-xs font-semibold tracking-wider uppercase text-[#94a3b8] mt-1.5">Real-Time Multiplayer Card Game</p>
      </div>

      {/* Form Card */}
      <div className="w-full rounded-2xl bg-[#141b26]/90 border border-[#243042] p-6 space-y-4 shadow-[0_12px_40px_rgba(0,0,0,0.6)] backdrop-blur-md">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[#94a3b8] mb-1.5">Display Name</label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value.slice(0, 20))}
            className="w-full bg-[#0b0f17] border border-[#243042] rounded-xl px-4 py-3 text-sm font-semibold text-white placeholder-[#475569] focus:outline-none focus:border-[#10b981] focus:ring-1 focus:ring-[#10b981] transition"
            placeholder="Enter your name"
            maxLength={20}
          />
        </div>

        <button
          onClick={handleCreate}
          disabled={!name.trim() || !connected || loading}
          className="w-full py-3 rounded-xl text-sm font-black tracking-wider uppercase text-white bg-[#10b981] hover:bg-[#059669] active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_4px_14px_rgba(16,185,129,0.35)] transition"
        >
          Create Room
        </button>

        <div className="relative flex items-center justify-center my-3">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#243042]" />
          </div>
          <span className="relative bg-[#141b26] px-3 text-[11px] font-bold text-[#64748b] uppercase tracking-widest">
            or join room
          </span>
        </div>

        <div>
          <input
            type="text"
            value={roomCode}
            onChange={e => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 5))}
            className="w-full bg-[#0b0f17] border border-[#243042] rounded-xl px-4 py-3 text-center text-xl tracking-[0.3em] font-mono font-bold text-[#38bdf8] placeholder-[#475569] uppercase focus:outline-none focus:border-[#38bdf8] focus:ring-1 focus:ring-[#38bdf8] transition"
            placeholder="ABCDE"
            maxLength={5}
          />
          <button
            onClick={handleJoin}
            disabled={!name.trim() || roomCode.length !== 5 || !connected || loading}
            className="w-full mt-2.5 py-3 rounded-xl text-sm font-black tracking-wider uppercase text-white bg-[#1e293b] hover:bg-[#334155] border border-[#334155] active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            Join Room
          </button>
        </div>
      </div>

      {!connected && (
        <p className="mt-4 text-xs text-[#8b949e]">Connecting to server...</p>
      )}
    </div>
  );
}
