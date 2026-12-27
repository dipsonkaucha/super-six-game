import React, { useState } from 'react';
import { Check, Palette, X } from 'lucide-react';
import {
  useStyle, CARD_SKINS, WALLPAPERS, CardSkinId, WallpaperId,
} from '../StyleContext';
import { CardTemplate } from './CardView';
import type { Card } from '@super6/shared';

const SAMPLE_CARD: Card = { id: 'sample', rank: 'A', suit: 'hearts', rankIndex: 0 };

function CardPreview({
  skin, active, onPick,
}: {
  skin: (typeof CARD_SKINS)[number];
  active: boolean;
  onPick: () => void;
}) {
  const vars = skin.vars;
  return (
    <button onClick={onPick} className="relative shrink-0" title={skin.name}>
      <div className="relative transition-transform hover:-translate-y-1">
        <CardTemplate
          card={SAMPLE_CARD}
          skin={skin.id}
          small
          skinVars={vars}
          className={`transition-all ${active ? 'ring-2 ring-[var(--cyan)] ring-offset-2 ring-offset-[var(--surface)]' : ''}`}
          style={{
            width: 36,
            height: 52,
            borderRadius: 6,
            boxShadow: active ? '0 0 0 2px var(--cyan)' : undefined,
          }}
        />
      </div>
      {active && (
        <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-cyan text-void flex items-center justify-center">
          <Check size={10} strokeWidth={3} />
        </span>
      )}
    </button>
  );
}

function WallPreview({ vars, active, onPick }: { vars: Record<string, string>; active: boolean; onPick: () => void }) {
  return (
    <button onClick={onPick} className="relative shrink-0">
      <div
        className="rounded-md transition-all"
        style={{
          width: 36,
          height: 36,
          background: `radial-gradient(ellipse at center, ${vars['--color-felt']} 0%, ${vars['--color-felt-dark']} 100%)`,
          border: active ? '2px solid var(--cyan)' : `1px solid ${vars['--color-felt-dark']}`,
        }}
      />
      {active && (
        <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-cyan text-void flex items-center justify-center">
          <Check size={10} strokeWidth={3} />
        </span>
      )}
    </button>
  );
}

export default function StylePicker({ onClose }: { onClose: () => void }) {
  const { cardSkin, wallpaper, setCardSkin, setWallpaper } = useStyle();

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className="fixed top-14 right-4 z-50 w-64 panel panel--elevated p-4 space-y-4 animate-fade-in">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Style
          </span>
          <button onClick={onClose} className="text-[var(--text-dim)] hover:text-[var(--text-primary)]">
            <X size={14} />
          </button>
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--text-dim)] mb-2">
            Card Skin
          </p>
          <div className="flex gap-2 flex-wrap">
            {CARD_SKINS.map(s => (
              <CardPreview
                key={s.id}
                skin={s}
                active={s.id === cardSkin}
                onPick={() => setCardSkin(s.id as CardSkinId)}
              />
            ))}
          </div>
        </div>

        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--text-dim)] mb-2">
            Table
          </p>
          <div className="flex gap-2 flex-wrap">
            {WALLPAPERS.map(w => (
              <WallPreview
                key={w.id}
                vars={w.vars}
                active={w.id === wallpaper}
                onPick={() => setWallpaper(w.id as WallpaperId)}
              />
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

export function StylePickerButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(o => !o)}
        className="p-2 rounded-lg bg-[var(--surface)] border border-[var(--border-dim)] text-[var(--fg-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-all"
        title="Card & Table Style"
      >
        <Palette size={16} />
      </button>
      {open && <StylePicker onClose={() => setOpen(false)} />}
    </>
  );
}
