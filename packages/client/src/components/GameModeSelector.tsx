import React from 'react';
import { Zap, Gamepad2 } from 'lucide-react';

type GameMode = 'standard' | 'quick_play';

interface GameModeSelectorProps {
  selectedMode: GameMode;
  onModeChange: (mode: GameMode) => void;
  disabled?: boolean;
}

const GAME_MODES: { value: GameMode; label: string; desc: string; icon: React.ReactNode; glowVar: string; accentVar: string }[] = [
  {
    value: 'standard',
    label: 'Standard',
    desc: 'Custom settings, your table',
    icon: <Gamepad2 size={20} />,
    glowVar: 'var(--mode-glow-standard)',
    accentVar: 'var(--cyan)',
  },
  {
    value: 'quick_play',
    label: 'Quick Play',
    desc: 'Instant match, auto-filled bots',
    icon: <Zap size={20} />,
    glowVar: 'var(--mode-glow-quick)',
    accentVar: 'var(--mode-accent-quick)',
  },
];

export default function GameModeSelector({ selectedMode, onModeChange, disabled = false }: GameModeSelectorProps) {
  return (
    <div className="space-y-3">
      <label className="text-[11px] font-bold text-[var(--fg-muted)] uppercase tracking-wider block">
        Game Mode
      </label>
      <div className="grid grid-cols-2 gap-2">
        {GAME_MODES.map(mode => {
          const isSel = selectedMode === mode.value;
          return (
            <button
              key={mode.value}
              type="button"
              onClick={() => !disabled && onModeChange(mode.value)}
              disabled={disabled}
              className={`relative group p-4 rounded-xl border-2 text-left transition-all duration-200 flex flex-col items-start gap-2 ${
                isSel
                  ? `bg-[var(--ink)] border-[var(--cyan)] shadow-[0_0_20px_-5px_${mode.glowVar}] text-[var(--text-primary)]`
                  : `bg-[var(--glass)] border-[var(--border-dim)] text-[var(--fg-muted)] hover:border-[var(--border-active)] hover:text-[var(--text-primary)] hover:shadow-[0_0_15px_-5px_${mode.glowVar}]`
              } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
              style={{ minHeight: '96px', '--mode-accent': mode.accentVar } as React.CSSProperties}
            >
              <div className="flex items-center gap-2">
                <span className={isSel ? 'text-[var(--text-primary)]' : `text-[var(--fg-muted)]`}>
                  {mode.icon}
                </span>
                <span className="text-sm font-bold tracking-wide uppercase">
                  {mode.label}
                </span>
              </div>
              <p className="text-[11px] text-[var(--fg-muted)] leading-snug group-hover:text-[var(--text-primary)] transition-colors">
                {mode.desc}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}