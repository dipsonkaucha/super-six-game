import React from 'react';
import type { Card } from '@super6/shared';
import { useStyle, type CardSkinId } from '../StyleContext';

export interface CardProps {
  card: Card;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
  faceDown?: boolean;
  small?: boolean;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnter?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  style?: React.CSSProperties;
  'data-card-idx'?: number;
}

const RANK_DISPLAY: Record<string, string> = {
  '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
  '10': '10', J: 'J', Q: 'Q', K: 'K', A: 'A', '2': '2',
};

const SUIT_SYMBOL: Record<string, string> = {
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
  spades: '♠',
};

const SUIT_CLASS: Record<string, string> = {
  hearts: 'card--red suit-hearts',
  diamonds: 'card--red suit-diamonds',
  clubs: 'card--blue suit-clubs',
  spades: 'card--blue suit-spades',
};

const COURT_RANKS = new Set(['J', 'Q', 'K']);

/* x/y are the pip's centre as a percentage of the card box.
   Layouts mimic a printed deck: 2 stacked, 3 diagonal, 4 corners, 5 quincunx,
   6–9 grids, 10 grid plus an extra bottom pip. */
type PipPos = readonly [number, number];

const SLOTS: Record<string, PipPos[]> = {
  '2': [[50, 22], [50, 78]],
  '3': [[20, 22], [50, 50], [80, 78]],
  '4': [[20, 22], [80, 22], [20, 78], [80, 78]],
  '5': [[20, 22], [80, 22], [50, 50], [20, 78], [80, 78]],
  '6': [[22, 22], [78, 22], [22, 50], [78, 50], [22, 78], [78, 78]],
  '7': [[22, 22], [78, 22], [22, 50], [50, 50], [78, 50], [22, 78], [78, 78]],
  '8': [[22, 20], [78, 20], [22, 50], [78, 50], [22, 80], [78, 80], [50, 35], [50, 65]],
  '9': [[22, 22], [50, 22], [78, 22], [22, 50], [50, 50], [78, 50], [22, 78], [50, 78], [78, 78]],
  '10': [
    [22, 22], [50, 22], [78, 22],
    [22, 50], [50, 50], [78, 50],
    [22, 78], [50, 78], [78, 78],
    [50, 90],
  ],
};

const PIXEL_BOX: Record<string, string> = {
  '2': '14% 40%',
  '3': '16% 38%',
  '4': '16% 36%',
  '5': '14% 32%',
  '6': '12% 26%',
  '7': '12% 24%',
  '8': '10% 22%',
  '9': '10% 19%',
  '10': '9% 17%',
};

function Pips({ rank, skin, suitSymbol }: { rank: string; skin: CardSkinId; suitSymbol: string }) {
  const slots = SLOTS[rank] ?? [];

  if (skin === 'pixel' || skin === 'retro') {
    return (
      <div className="card__pips" aria-hidden="true">
        {slots.map(([x, y], i) => {
          const [w, h] = (PIXEL_BOX[rank] ?? '12% 24%').split(' ');
          return (
            <span
              key={`${x}-${y}-${i}`}
              className={`card__pip card__pip--square ${skin === 'retro' ? 'card__pip--retro' : ''}`}
              style={{ left: `${x}%`, top: `${y}%`, width: w, height: h }}
            />
          );
        })}
      </div>
    );
  }

  const size = skin === 'classic' ? '0.34em' : skin === 'vintage' ? '0.4em' : '0.3em';

  return (
    <div className="card__pips" aria-hidden="true" style={{ fontSize: size }}>
      {slots.map(([x, y], i) => (
        <span key={`${x}-${y}-${i}`} className="card__pip card__pip--glyph">
          {suitSymbol}
        </span>
      ))}
    </div>
  );
}

function CourtArtSvg({ rank }: { rank: string }) {
  // Simple pixel/neon styled SVG representations for King, Queen, Jack
  if (rank === 'K') {
    return (
      <svg width="28" height="28" viewBox="0 0 16 16" fill="currentColor" style={{ imageRendering: 'pixelated' }}>
        <path d="M2 12h12v2H2zM3 4h2v2H3zm8 0h2v2h-2zM2 6h12v2H2zM4 8h8v4H4z" />
        <path d="M5 2h2v2H5zm4 0h2v2H9z" />
      </svg>
    );
  }
  if (rank === 'Q') {
    return (
      <svg width="28" height="28" viewBox="0 0 16 16" fill="currentColor" style={{ imageRendering: 'pixelated' }}>
        <path d="M2 12h12v2H2zM4 4h8v2H4zM3 6h10v6H3z" />
        <circle cx="8" cy="3" r="1.5" />
      </svg>
    );
  }
  // Jack
  return (
    <svg width="28" height="28" viewBox="0 0 16 16" fill="currentColor" style={{ imageRendering: 'pixelated' }}>
      <path d="M2 12h12v2H2zM5 3h6v2H5zM4 5h8v7H4z" />
      <path d="M11 2h2v3h-2z" />
    </svg>
  );
}

function CourtArt({ rank, suitSymbol, skin }: { rank: string; suitSymbol: string; skin: CardSkinId }) {
  if (skin === 'minimal') {
    return (
      <div className="card__court">
        <span className="card__court-rank">{rank}</span>
        <span className="card__suit card__suit--center">{suitSymbol}</span>
      </div>
    );
  }

  if (skin === 'pixel' || skin === 'retro') {
    return (
      <div className={`card__pixel-court ${skin === 'retro' ? 'card__retro-court' : ''}`}>
        <CourtArtSvg rank={rank} />
        <span className="card__pixel-suit">{suitSymbol}</span>
      </div>
    );
  }

  if (skin === 'neon') {
    return (
      <div className="card__neon-court">
        <span className="card__neon-rank">{rank}</span>
        <CourtArtSvg rank={rank} />
        <span className="card__pixel-suit">{suitSymbol}</span>
      </div>
    );
  }

  const vintage = skin === 'vintage';
  return (
    <div className={`card__medallion ${vintage ? 'card__medallion--vintage' : 'card__medallion--classic'}`}>
      <span className="card__medallion-rank">{rank}</span>
      <span className="card__suit card__suit--medallion">{suitSymbol}</span>
    </div>
  );
}

function Center({ card, rank, suitSymbol, skin }: {
  card: Card;
  rank: string;
  suitSymbol: string;
  skin: CardSkinId;
}) {
  if (COURT_RANKS.has(rank)) {
    return <CourtArt rank={rank} suitSymbol={suitSymbol} skin={skin} />;
  }

  if (skin === 'minimal') {
    if (rank === 'A') {
      return (
        <div className="card__center">
          <span className="card__suit card__suit--center card__suit--giant">{suitSymbol}</span>
        </div>
      );
    }
    return <Pips rank={rank} skin={skin} suitSymbol={suitSymbol} />;
  }

  if (rank === 'A') {
    return (
      <div className="card__center">
        <span
          className={`card__pip ${skin === 'pixel' || skin === 'retro' ? 'card__pip--square' : ''} ${skin === 'retro' ? 'card__pip--retro' : ''}`}
          style={{
            left: '50%',
            top: '50%',
            width: skin === 'vintage' ? '22%' : skin === 'pixel' || skin === 'retro' ? '26%' : '26%',
            height: skin === 'pixel' || skin === 'retro' ? '26%' : '14%',
          }}
        >
          {skin === 'pixel' || skin === 'retro' ? '' : suitSymbol}
        </span>
      </div>
    );
  }

  return <Pips rank={rank} skin={skin} suitSymbol={suitSymbol} />;
}

export interface CardTemplateProps extends Omit<CardProps, 'faceDown'> {
  skin: CardSkinId;
  /** Optional inline CSS overrides so a preview can render a non-active skin. */
  skinVars?: Record<string, string>;
}

/** A single face-up card rendered as one of the four physical templates. */
export function CardTemplate({
  card, skin, skinVars, small, className = '', style, ...rest
}: CardTemplateProps) {
  const rank = RANK_DISPLAY[card.rank] ?? card.rank;
  const suitSymbol = SUIT_SYMBOL[card.suit] ?? '♠';
  const suitClass = SUIT_CLASS[card.suit] ?? 'card--blue suit-spades';

  const w = small ? 40 : 56;
  const h = small ? 58 : 80;

  return (
    <div
      className={`card card-face rounded-md flex-shrink-0 ${suitClass} ${small ? 'card--sm' : ''} ${className}`}
      style={{
        width: w,
        height: h,
        ...style,
        ...(skinVars ? skinVars : null),
      }}
      data-skin={skin}
      {...rest}
    >
      {(skin === 'classic' || skin === 'vintage') && <div className="card__frame" aria-hidden="true" />}

      <div className="card__corner card__corner--tl">
        <span className="card__rank">{rank}</span>
        <span className="card__suit">{suitSymbol}</span>
      </div>

      <Center card={card} rank={rank} suitSymbol={suitSymbol} skin={skin} />

      <div className="card__corner card__corner--br">
        <span className="card__rank">{rank}</span>
        <span className="card__suit">{suitSymbol}</span>
      </div>
    </div>
  );
}

export default function CardView({
  card, selected, onClick, className = '', faceDown, small,
  draggable, onDragStart, onDragEnter, onDragOver, onDragEnd, onDrop, style,
  ...rest
}: CardProps) {
  const { cardSkin } = useStyle();

  if (faceDown) {
    return (
      <div
        className={`card card--back rounded-md flex-shrink-0 ${small ? 'card--sm' : ''} ${className}`}
        style={{
          width: small ? 40 : 56,
          height: small ? 58 : 80,
          ...style,
        }}
        {...rest}
      >
        <div className="card__back-inner">
          <span className="card__back-logo">S6</span>
        </div>
      </div>
    );
  }

  return (
    <CardTemplate
      card={card}
      skin={cardSkin}
      selected={selected}
      onClick={onClick}
      className={`${selected ? 'card--selected' : ''} ${draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'} ${className}`}
      small={small}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDrop={onDrop}
      style={style}
      {...rest}
    />
  );
}