import React, { createContext, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { useTheme } from './ThemeContext';

export type CardSkinId = 'classic' | 'minimal' | 'vintage' | 'pixel' | 'neon' | 'retro';
export type WallpaperId = 'midnight' | 'emerald' | 'crimson' | 'violet' | 'slate';

export interface CardSkinDef {
  id: CardSkinId;
  name: string;
  short: string;
  vars: Record<string, string>;
  lightVars?: Record<string, string>;
}

export interface WallpaperDef {
  id: WallpaperId;
  name: string;
  vars: Record<string, string>;
  lightVars?: Record<string, string>;
}

export const CARD_SKINS: CardSkinDef[] = [
  {
    id: 'classic',
    name: 'Classic Ornate',
    short: 'Classic',
    vars: {
      '--card-face': '#fffdf9',
      '--card-red': '#c62828',
      '--card-blue': '#1e293b',
      '--card-edge': 'rgba(30, 41, 59, 0.20)',
      '--card-shadow': '0 2px 8px rgba(0, 0, 0, 0.40)',
      '--card-back-1': '#1e3a8a',
      '--card-back-2': '#0f172a',
      '--card-back-accent': '#38bdf8',
    },
    lightVars: {
      '--card-face': '#ffffff',
      '--card-red': '#b91c1c',
      '--card-blue': '#1e293b',
      '--card-edge': 'rgba(15, 23, 42, 0.15)',
      '--card-shadow': '0 1px 4px rgba(15, 23, 42, 0.15)',
      '--card-back-1': '#1d4ed8',
      '--card-back-2': '#1e40af',
      '--card-back-accent': '#93c5fd',
    },
  },
  {
    id: 'minimal',
    name: 'Minimalist Vector',
    short: 'Minimal',
    vars: {
      '--card-face': '#f8fafc',
      '--card-red': '#e11d48',
      '--card-blue': '#0284c7',
      '--card-edge': 'rgba(255, 255, 255, 0.12)',
      '--card-shadow': '0 2px 6px rgba(0, 0, 0, 0.30)',
      '--card-back-1': '#0f172a',
      '--card-back-2': '#020617',
      '--card-back-accent': '#06b6d4',
    },
    lightVars: {
      '--card-face': '#ffffff',
      '--card-red': '#e11d48',
      '--card-blue': '#0284c7',
      '--card-edge': 'rgba(15, 23, 42, 0.10)',
      '--card-shadow': '0 1px 3px rgba(15, 23, 42, 0.12)',
      '--card-back-1': '#e2e8f0',
      '--card-back-2': '#cbd5e1',
      '--card-back-accent': '#0284c7',
    },
  },
  {
    id: 'vintage',
    name: 'Vintage Poker',
    short: 'Vintage',
    vars: {
      '--card-face': '#f5efdf',
      '--card-red': '#b91c1c',
      '--card-blue': '#1c1917',
      '--card-edge': 'rgba(120, 113, 108, 0.30)',
      '--card-shadow': '0 2px 8px rgba(0, 0, 0, 0.35)',
      '--card-back-1': '#7f1d1d',
      '--card-back-2': '#450a0a',
      '--card-back-accent': '#f59e0b',
    },
    lightVars: {
      '--card-face': '#faf6ee',
      '--card-red': '#b91c1c',
      '--card-blue': '#1c1917',
      '--card-edge': 'rgba(120, 113, 108, 0.20)',
      '--card-shadow': '0 1px 4px rgba(0, 0, 0, 0.15)',
      '--card-back-1': '#991b1b',
      '--card-back-2': '#7f1d1d',
      '--card-back-accent': '#fbbf24',
    },
  },
  {
    id: 'pixel',
    name: 'Pixel Art',
    short: 'Pixel',
    vars: {
      '--card-face': '#e5e7eb',
      '--card-red': '#ef4444',
      '--card-blue': '#3b82f6',
      '--card-edge': '#111827',
      '--card-shadow': '3px 3px 0px #000000',
      '--card-back-1': '#374151',
      '--card-back-2': '#1f2937',
      '--card-back-accent': '#10b981',
    },
    lightVars: {
      '--card-face': '#f3f4f6',
      '--card-red': '#ef4444',
      '--card-blue': '#3b82f6',
      '--card-edge': '#1f2937',
      '--card-shadow': '3px 3px 0px rgba(0,0,0,0.2)',
      '--card-back-1': '#9ca3af',
      '--card-back-2': '#6b7280',
      '--card-back-accent': '#059669',
    },
  },
  {
    id: 'neon',
    name: 'Neon Arcade',
    short: 'Neon',
    vars: {
      '--card-face': '#111827',
      '--card-red': '#fb5f6c',
      '--card-blue': '#60a5fa',
      '--card-edge': '#374151',
      '--card-shadow': '0 0 0 2px #374151, 0 4px 14px rgba(0, 0, 0, 0.55)',
      '--card-back-1': '#1e293b',
      '--card-back-2': '#0b1220',
      '--card-back-accent': '#f59e0b',
    },
    lightVars: {
      '--card-face': '#ffffff',
      '--card-red': '#dc2626',
      '--card-blue': '#2563eb',
      '--card-edge': 'rgba(15, 23, 42, 0.18)',
      '--card-shadow': '0 1px 4px rgba(15, 23, 42, 0.2)',
      '--card-back-1': '#e2e8f0',
      '--card-back-2': '#cbd5e1',
      '--card-back-accent': '#f59e0b',
    },
  },
  {
    id: 'retro',
    name: 'Retro Pixel',
    short: 'Retro',
    vars: {
      '--card-face': '#f8f5e8',
      '--card-red': '#cc2222',
      '--card-blue': '#1a1a1a',
      '--card-edge': '#5a5a4a',
      '--card-shadow': '2px 2px 0px #5a5a4a, 4px 4px 0px #3d3d30',
      '--card-back-1': '#3d3d30',
      '--card-back-2': '#1f1f17',
      '--card-back-accent': '#f59e0b',
    },
    lightVars: {
      '--card-face': '#fffef5',
      '--card-red': '#c62828',
      '--card-blue': '#1e293b',
      '--card-edge': '#8a8a7a',
      '--card-shadow': '2px 2px 0px #b0b0a0, 4px 4px 0px #808070',
      '--card-back-1': '#6b7280',
      '--card-back-2': '#4b5563',
      '--card-back-accent': '#d97706',
    },
  },
];

export const WALLPAPERS: WallpaperDef[] = [
  {
    id: 'midnight',
    name: 'Midnight Teal',
    vars: { '--color-felt': '#0d3a46', '--color-felt-dark': '#041419' },
    lightVars: { '--color-felt': '#9cc4d1', '--color-felt-dark': '#6f9dae' },
  },
  {
    id: 'emerald',
    name: 'Casino Emerald',
    vars: { '--color-felt': '#166644', '--color-felt-dark': '#04291a' },
    lightVars: { '--color-felt': '#a9d3b4', '--color-felt-dark': '#74a883' },
  },
  {
    id: 'crimson',
    name: 'Crimson Velvet',
    vars: { '--color-felt': '#6d1a30', '--color-felt-dark': '#21060f' },
    lightVars: { '--color-felt': '#e0a6bc', '--color-felt-dark': '#b56f8e' },
  },
  {
    id: 'violet',
    name: 'Royal Violet',
    vars: { '--color-felt': '#3d2066', '--color-felt-dark': '#10061f' },
    lightVars: { '--color-felt': '#cabfe8', '--color-felt-dark': '#9587c4' },
  },
  {
    id: 'slate',
    name: 'Slate Ink',
    vars: { '--color-felt': '#2b3340', '--color-felt-dark': '#0a0d12' },
    lightVars: { '--color-felt': '#b2c0d4', '--color-felt-dark': '#7e90a8' },
  },
];

const STORAGE_KEY = 'super6_style';

interface StyleContextType {
  cardSkin: CardSkinId;
  wallpaper: WallpaperId;
  setCardSkin: (id: CardSkinId) => void;
  setWallpaper: (id: WallpaperId) => void;
}

const StyleContext = createContext<StyleContextType | undefined>(undefined);

function loadStored(): { cardSkin: CardSkinId; wallpaper: WallpaperId } {
  const fallback: { cardSkin: CardSkinId; wallpaper: WallpaperId } = {
    cardSkin: 'classic',
    wallpaper: 'midnight',
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        cardSkin: CARD_SKINS.some(s => s.id === parsed.cardSkin) ? parsed.cardSkin : fallback.cardSkin,
        wallpaper: WALLPAPERS.some(w => w.id === parsed.wallpaper) ? parsed.wallpaper : fallback.wallpaper,
      };
    }
  } catch {
    // corrupted storage — fall through to defaults
  }
  return fallback;
}

export function StyleProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(loadStored);
  const [cardSkin, setCardSkin] = useState<CardSkinId>(initial.cardSkin);
  const [wallpaper, setWallpaper] = useState<WallpaperId>(initial.wallpaper);
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === 'light';

  useEffect(() => {
    const root = document.documentElement;
    const skin = CARD_SKINS.find(s => s.id === cardSkin) ?? CARD_SKINS[0];
    const wall = WALLPAPERS.find(w => w.id === wallpaper) ?? WALLPAPERS[0];
    const skinVars = isLight ? skin.lightVars ?? skin.vars : skin.vars;
    const wallVars = isLight ? wall.lightVars ?? wall.vars : wall.vars;
    const apply = (vars: Record<string, string>) => {
      Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
    };
    // Drop overrides from a previous skin/wallpaper/theme that this one doesn't
    // define, so the base :root values in index.css take over instead.
    const known = new Set([
      ...Object.keys(skinVars),
      ...Object.keys(wallVars),
      ...Object.keys(skin.vars),
      ...Object.keys(wall.vars),
    ]);
    Object.keys(root.style)
      .filter(k => k.startsWith('--') && !known.has(k))
      .forEach(k => root.style.removeProperty(k));
    apply(skinVars);
    apply(wallVars);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ cardSkin, wallpaper }));
  }, [cardSkin, wallpaper, isLight]);

  const value = useMemo(
    () => ({ cardSkin, wallpaper, setCardSkin, setWallpaper }),
    [cardSkin, wallpaper],
  );

  return <StyleContext.Provider value={value}>{children}</StyleContext.Provider>;
}

export function useStyle() {
  const context = useContext(StyleContext);
  if (!context) {
    throw new Error('useStyle must be used within a StyleProvider');
  }
  return context;
}