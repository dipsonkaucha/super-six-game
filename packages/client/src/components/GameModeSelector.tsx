import React from 'react';
import { Zap, Gamepad2 } from 'lucide-react';

type GameMode = 'standard' | 'quick_play';

interface GameModeSelectorProps {
  selectedMode: GameMode;
  onModeChange: (mode: GameMode) => void;
  disabled?: boolean;
}

const GAME_MODES: { value: GameMode; label: string; desc: string; icon: React.ReactNode; accent: string; glow: string }[] = [
  {
    value: 'standard',
    label: 'Standard',
    desc: 'Custom settings, your table',
    icon: <Gamepad2 size={20} />,
    accent: '#f8fafc',
    glow: 'rgba(248, 250, 252, 0.35)'
  },
  {
    value: 'quick_play',
    label: 'Quick Play',
    desc: 'Instant match, auto-filled bots',
    icon: <Zap size={20} />,
    accent: '#00ffa3',
    glow: 'rgba(0, 255, 163, 0.35)'
  },
];

export default function GameModeSelector({ selectedMode, onModeChange, disabled = false }: GameModeSelectorProps) {
  return (
    <div className="space-y-3">
      <label className="text-[11px] font-bold text-[#6b7280] uppercase tracking-wider block">
        Game Mode
      </label>
      <div className="grid grid-cols-2 gap-2">
        {GAME_MODES.map(mode => (
          <button
            key={mode.value}
            type="button"
            onClick={() => !disabled && onModeChange(mode.value)}
            disabled={disabled}
            className={`relative group p-4 rounded-xl border-2 text-left transition-all duration-200 flex flex-col items-start gap-2 ${
              selectedMode === mode.value
                ? `bg-[#0d1117] border-current shadow-[0_0_20px_-5px_${mode.glow}] text-white`
                : `bg-[#040608] border-[#1c2330] text-[#6b7280] hover:border-[${mode.accent}] hover:text-white hover:shadow-[0_0_15px_-5px_${mode.glow}]`
            } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
            style={{ minHeight: '96px', '--mode-accent': mode.accent } as React.CSSProperties}
          >
            <div className="flex items-center gap-2">
              <span className={selectedMode === mode.value ? 'text-white' : `text-[${mode.accent}]`}>
                {mode.icon}
              </span>
              <span className="text-sm font-bold tracking-wide uppercase">
                {mode.label}
              </span>
            </div>
            <p className="text-[11px] text-[#6b7280] leading-snug group-hover:text-[#9ca3af] transition-colors">
              {mode.desc}
            </p>
            {selectedMode === mode.value && (
              <div className="absolute inset-0 border-2 border-current/50 rounded-xl pointer-events-none" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}