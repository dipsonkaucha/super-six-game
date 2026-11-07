import React, { useState } from 'react';
import { useSocket } from '../SocketContext';
import { ArrowLeft, User, Bot, X } from 'lucide-react';

export default function Lobby() {
  const { socket, roomState, playerId } = useSocket();
  const [selectedBotCount, setSelectedBotCount] = useState<number>(3);
  const [botDifficulty, setBotDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [isStarting, setIsStarting] = useState(false);

  if (!roomState) return null;

  const isHost = roomState.hostId === playerId;
  const humanCount = roomState.players.filter(p => !p.isBot).length;
  const existingBots = roomState.players.filter(p => p.isBot);
  const maxBotsAllowed = Math.max(0, 6 - humanCount);

  // If there are other humans or bots, canStart condition
  const totalPlayersIfStart = isHost && existingBots.length === 0
    ? humanCount + Math.min(selectedBotCount, maxBotsAllowed)
    : roomState.players.length;

  const canStart = totalPlayersIfStart >= 2;

  const removeBot = (id: string) => socket.emit('remove_bot', { botId: id });
  const kickPlayer = (id: string) => socket.emit('kick', { playerId: id });
  const updateSettings = (decks: number, timer: number | null) =>
    socket.emit('update_settings', { numDecks: decks, turnTimerSeconds: timer });

  const handleStartGame = () => {
    if (!isHost || isStarting) return;
    setIsStarting(true);

    // If host selected bots on the setup panel and hasn't manually added them yet,
    // auto-add the selected bots before starting the game
    if (existingBots.length === 0 && selectedBotCount > 0 && maxBotsAllowed > 0) {
      const botsToAdd = Math.min(selectedBotCount, maxBotsAllowed);
      for (let i = 0; i < botsToAdd; i++) {
        socket.emit('add_bot', { difficulty: botDifficulty });
      }
      // Brief delay to allow server to register bots before firing start_game
      setTimeout(() => {
        socket.emit('start_game');
      }, 300);
    } else {
      socket.emit('start_game');
    }
  };

  const handleLeave = () => {
    localStorage.removeItem('super6_lastRoom');
    window.location.href = '/';
  };

  return (
    <div className="flex-1 w-full max-w-xl p-4 flex flex-col min-h-0">
      <div className="rounded-lg bg-[#161b22] border border-[#30363d] overflow-hidden flex-1 flex flex-col min-h-0 shadow-xl">
        
        {/* Header */}
        <div className="p-4 border-b border-[#30363d] flex items-center justify-between shrink-0 bg-[#0d1117]">
          <div className="flex items-center gap-2.5">
            <button
              onClick={handleLeave}
              className="p-1.5 rounded-md hover:bg-[#21262d] text-[#8b949e] hover:text-white transition"
              title="Leave Room"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <h2 className="text-base font-semibold text-white leading-tight">Game Lobby</h2>
              <p className="text-xs text-[#8b949e]">Configure players and rules</p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-[#161b22] border border-[#30363d] rounded-md px-3 py-1.5">
            <span className="text-[11px] font-medium text-[#8b949e] uppercase">Room Code</span>
            <span className="font-mono font-bold text-sm text-[#58a6ff] tracking-widest">{roomState.roomCode}</span>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 flex-1 overflow-y-auto space-y-5 custom-scrollbar min-h-0">
          
          {/* Players List */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#8b949e] uppercase tracking-wider">
                Players ({roomState.players.length}/6)
              </span>
            </div>

            <div className="space-y-1.5">
              {roomState.players.map(p => (
                <div
                  key={p.id}
                  className="rounded-md bg-[#0d1117] border border-[#30363d] px-3 py-2.5 flex items-center justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-[#21262d] border border-[#30363d] flex items-center justify-center text-[#8b949e]">
                      {p.isBot ? <Bot size={15} /> : <User size={15} />}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-white">{p.name}</span>
                        {p.id === playerId && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#238636]/20 text-[#3fb950] border border-[#238636]/40">
                            You
                          </span>
                        )}
                        {p.id === roomState.hostId && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#1f6feb]/20 text-[#58a6ff] border border-[#1f6feb]/40">
                            Host
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[#8b949e]">
                        {p.isBot ? `Bot • ${p.botDifficulty}` : p.isOnline ? 'Ready' : 'Disconnected'}
                      </span>
                    </div>
                  </div>

                  {isHost && p.id !== playerId && (
                    <button
                      onClick={() => p.isBot ? removeBot(p.id) : kickPlayer(p.id)}
                      className="p-1 rounded hover:bg-[#21262d] text-[#8b949e] hover:text-[#f85149] transition"
                      title="Remove"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Quick Bot Setup (Mobbin Layout: Difficulty stacked under Opponents) */}
          {isHost && maxBotsAllowed > 0 && existingBots.length === 0 && (
            <div className="rounded-xl bg-[#0b0f17] border border-[#243042] p-4 space-y-3.5 shadow-sm">
              <span className="text-xs font-bold text-[#f8fafc] uppercase tracking-wider block">
                Add AI Opponents
              </span>

              <div className="flex flex-col gap-3">
                {/* 1. Opponents Row */}
                <div>
                  <label className="text-[11px] font-bold text-[#94a3b8] uppercase tracking-wider block mb-1.5">
                    Opponents
                  </label>
                  <div className="flex gap-1.5">
                    {Array.from({ length: maxBotsAllowed }, (_, i) => i + 1).map(n => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setSelectedBotCount(n)}
                        className={`flex-1 py-2 rounded-lg text-xs font-bold border transition ${
                          selectedBotCount === n
                            ? 'bg-[#1e293b] text-white border-[#38bdf8] shadow-[0_0_12px_rgba(56,189,248,0.3)]'
                            : 'bg-[#141b26] text-[#64748b] border-[#243042] hover:text-white'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Difficulty Level Row (Stacked below Opponents) */}
                <div>
                  <label className="text-[11px] font-bold text-[#94a3b8] uppercase tracking-wider block mb-1.5">
                    Difficulty Level
                  </label>
                  <div className="flex gap-1.5">
                    {(['easy', 'medium', 'hard'] as const).map(d => {
                      const isSel = botDifficulty === d;
                      const activeColor =
                        d === 'easy'
                          ? 'border-[#10b981] text-[#34d399] shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                          : d === 'medium'
                          ? 'border-[#38bdf8] text-[#38bdf8] shadow-[0_0_12px_rgba(56,189,248,0.3)]'
                          : 'border-[#f43f5e] text-[#fb7185] shadow-[0_0_12px_rgba(244,63,94,0.3)]';
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setBotDifficulty(d)}
                          className={`flex-1 py-2 rounded-lg text-xs font-bold border capitalize transition ${
                            isSel
                              ? `bg-[#1e293b] ${activeColor}`
                              : 'bg-[#141b26] text-[#64748b] border-[#243042] hover:text-white'
                          }`}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Room Settings (Mobbin Layout: Turn Timer stacked under Decks) */}
          <div className="rounded-xl bg-[#0b0f17] border border-[#243042] p-4 space-y-3.5 shadow-sm">
            <span className="text-xs font-bold text-[#f8fafc] uppercase tracking-wider block">
              Match Settings
            </span>

            <div className="flex flex-col gap-3">
              {/* 1. Decks */}
              <div>
                <label className="text-[11px] font-bold text-[#94a3b8] uppercase tracking-wider block mb-1.5">
                  Decks
                </label>
                <div className="flex gap-1.5">
                  {[2, 3, 4].map(n => (
                    <button
                      key={n}
                      disabled={!isHost}
                      onClick={() => updateSettings(n, roomState.settings.turnTimerSeconds)}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold border transition ${
                        roomState.settings.numDecks === n
                          ? 'bg-[#1e293b] text-white border-[#38bdf8] shadow-[0_0_12px_rgba(56,189,248,0.3)]'
                          : 'bg-[#141b26] text-[#64748b] border-[#243042] hover:text-white'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Turn Timer (Stacked below Decks) */}
              <div>
                <label className="text-[11px] font-bold text-[#94a3b8] uppercase tracking-wider block mb-1.5">
                  Turn Timer
                </label>
                <div className="flex gap-1.5">
                  {([[null, 'Off'], [30, '30s'], [60, '60s']] as const).map(([val, label]) => (
                    <button
                      key={String(label)}
                      disabled={!isHost}
                      onClick={() => updateSettings(roomState.settings.numDecks, val as number | null)}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold border transition ${
                        roomState.settings.turnTimerSeconds === val
                          ? 'bg-[#1e293b] text-white border-[#38bdf8] shadow-[0_0_12px_rgba(56,189,248,0.3)]'
                          : 'bg-[#141b26] text-[#64748b] border-[#243042] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Start Game Footer Button */}
        <div className="p-4 border-t border-[#30363d] bg-[#0d1117] shrink-0">
          <button
            onClick={handleStartGame}
            disabled={!isHost || !canStart || isStarting}
            className="w-full py-3.5 rounded-xl text-sm font-black tracking-wider uppercase text-white bg-[#10b981] hover:bg-[#059669] active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_4px_14px_rgba(16,185,129,0.35)] transition"
          >
            {isHost
              ? canStart
                ? isStarting
                  ? 'Starting...'
                  : 'Start Game'
                : 'Need at least 2 players'
              : 'Waiting for host to start...'}
          </button>
        </div>
      </div>
    </div>
  );
}
