import React, { useState } from 'react';
import { useSocket } from '../SocketContext';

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

  const gameMode = roomState.settings.gameMode || 'standard';

  // Game mode specific behaviors (only Standard and Quick Play now)
  const isQuickPlay = gameMode === 'quick_play';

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
      <div className="panel panel-glow flex flex-col min-h-0">

        {/* Header */}
        <div className="panel border-b p-4 flex items-center justify-between shrink-0 flex-nowrap">
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <button
              onClick={handleLeave}
              className="btn btn--ghost px-2 py-1 rounded-lg shrink-0 text-xs font-medium"
              title="Leave Room"
            >
              Leave
            </button>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-white leading-tight truncate">Game Lobby</h2>
              <p className="text-xs text-muted truncate">
                {isQuickPlay ? 'Quick match — no timer, auto-filled' : 'Configure players and rules'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 panel border border-glass-muted rounded-lg px-3 py-1.5 shrink-0">
            <span className="text-[11px] font-medium text-muted uppercase">Room Code</span>
            <span className="font-mono font-bold text-sm text-cyan tracking-widest">{roomState.roomCode}</span>
            {/* Game Mode Badge */}
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              isQuickPlay ? 'bg-mint/20 text-mint border-mint/40' : 'bg-cyan/20 text-cyan border-cyan/40'
            } border`}>
              {isQuickPlay ? 'Quick' : 'Standard'}
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="panel p-4 flex-1 overflow-y-auto space-y-5 custom-scrollbar min-h-0">

          {/* Players List */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-muted uppercase tracking-wider">
                Players ({roomState.players.length}/6)
              </span>
            </div>

            <div className="space-y-1.5">
              {roomState.players.map(p => (
                <div
                  key={p.id}
                  className="panel border border-glass-muted px-3 py-2.5 flex items-center justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full panel border border-glass-muted flex items-center justify-center text-muted text-[10px] font-bold">
                      <span>{p.isBot ? 'BOT' : 'PLR'}</span>
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold text-white truncate max-w-[140px]">{p.name}</span>
                        {p.id === playerId && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-mint/20 text-mint border border-mint/40">
                            You
                          </span>
                        )}
                        {p.id === roomState.hostId && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-cyan/20 text-cyan border border-cyan/40">
                            Host
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-muted">
                        {p.isBot ? `Bot • ${p.botDifficulty}` : p.isOnline ? 'Ready' : 'Disconnected'}
                      </span>
                    </div>
                  </div>

                  {isHost && p.id !== playerId && (
                    <button
                      onClick={() => p.isBot ? removeBot(p.id) : kickPlayer(p.id)}
                      className="btn btn--ghost p-1.5 rounded"
                      title="Remove"
                    >
                      <span className="font-bold">×</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Quick Bot Setup - Hidden for Quick Play (auto-filled) */}
          {isHost && maxBotsAllowed > 0 && existingBots.length === 0 && !isQuickPlay && (
            <div className="panel border border-glass-muted p-4 space-y-3.5">
              <span className="text-xs font-bold text-white uppercase tracking-wider block">
                Add AI Opponents
              </span>

              <div className="flex flex-col gap-3">
                {/* 1. Opponents Row */}
                <div>
                  <label className="text-[11px] font-bold text-muted uppercase tracking-wider block mb-1.5">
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
                            ? 'bg-glass text-white border-cyan shadow-[0_0_15px_rgba(0,229,255,0.5)]'
                            : 'bg-void text-muted border-glass-muted hover:text-white'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Difficulty Level Row (Stacked below Opponents) */}
                <div>
                  <label className="text-[11px] font-bold text-muted uppercase tracking-wider block mb-1.5">
                    Difficulty Level
                  </label>
                  <div className="flex gap-1.5">
                    {(['easy', 'medium', 'hard'] as const).map(d => {
                      const isSel = botDifficulty === d;
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setBotDifficulty(d)}
                          className={`flex-1 py-2 rounded-lg text-xs font-bold border capitalize transition ${
                            isSel
                              ? 'bg-glass text-white border-cyan shadow-[0_0_15px_rgba(0,229,255,0.5)]'
                              : 'bg-void text-muted border-glass-muted hover:text-white'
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

          {/* Room Settings - Different behavior per game mode */}
          <div className="panel border border-glass-muted p-4 space-y-3.5">
            <span className="text-xs font-bold text-white uppercase tracking-wider block">
              Match Settings
            </span>

            <div className="flex flex-col gap-3">
              {/* 1. Decks */}
              <div>
                <label className="text-[11px] font-bold text-muted uppercase tracking-wider block mb-1.5">
                  Decks
                </label>
                <div className="flex gap-1.5">
                  {[2, 3, 4].map(n => (
                    <button
                      key={n}
                      disabled={!isHost || isQuickPlay}
                      onClick={() => updateSettings(n, roomState.settings.turnTimerSeconds)}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold border transition ${
                        roomState.settings.numDecks === n
                          ? 'bg-glass text-white border-cyan shadow-[0_0_15px_rgba(0,229,255,0.5)]'
                          : 'bg-void text-muted border-glass-muted hover:text-white disabled:opacity-40 disabled:cursor-not-allowed'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                {isQuickPlay && (
                  <p className="text-[11px] text-muted mt-1 text-center">
                    Auto: 2 decks for quick play
                  </p>
                )}
              </div>

              {/* 2. Turn Timer (Stacked below Decks) */}
              {!isQuickPlay && (
                <div>
                  <label className="text-[11px] font-bold text-muted uppercase tracking-wider block mb-1.5">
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
                            ? 'bg-glass text-white border-cyan shadow-[0_0_15px_rgba(0,229,255,0.5)]'
                            : 'bg-void text-muted border-glass-muted hover:text-white disabled:opacity-40 disabled:cursor-not-allowed'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Play Info */}
              {isQuickPlay && (
                <div className="panel border border-glass-muted p-3 text-center">
                  <p className="text-xs text-mint font-medium">Quick Play Mode</p>
                  <p className="text-[11px] text-muted mt-0.5">
                    Auto-matched • No timer • 2 decks • Medium bots
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Start Game Footer Button */}
        <div className="p-4 border-t panel shrink-0">
          <button
            onClick={handleStartGame}
            disabled={!isHost || !canStart || isStarting}
            className="btn btn--primary w-full py-3.5 rounded-xl text-sm font-black tracking-wider uppercase"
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