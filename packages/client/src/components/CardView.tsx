import React, { useState } from 'react';
import type { Card } from '@super6/shared';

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

/**
 * Base path to the deck artwork. Overridable via VITE_CARD_ASSETS_BASE so a
 * different skin can be swapped in without touching this component.
 * Expected layout: {base}/{hearts|diamonds|clubs|spades}/{A,2..10,J,Q,K}.png
 */
const CARD_ASSETS_BASE: string =
  (import.meta.env.VITE_CARD_ASSETS_BASE as string | undefined) || '/assets/skins/pixelatedCard/';

const RANK_DISPLAY: Record<string, string> = {
  '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
  '10': '10', J: 'J', Q: 'Q', K: 'K', A: 'A', '2': '2',
};

/* Unicode suit symbols — used only for the missing-asset text fallback */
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

export default function CardView({
  card, selected, onClick, className = '', faceDown, small,
  draggable, onDragStart, onDragEnter, onDragOver, onDragEnd, onDrop, style,
  ...rest
}: CardProps) {
  const [imgOk, setImgOk] = useState(true);

  const rank = RANK_DISPLAY[card.rank] ?? card.rank;
  const suitSymbol = SUIT_SYMBOL[card.suit] ?? '♠';
  const suitClass = SUIT_CLASS[card.suit] ?? 'card--blue suit-spades';
  const assetPath = `${CARD_ASSETS_BASE}${card.suit}/${card.rank}.png`;

  const w = small ? 40 : 56;
  const h = small ? 58 : 80;

  if (faceDown) {
    return (
      <div
        className={`card card--back rounded-md flex-shrink-0 ${small ? 'card--sm' : ''} ${className}`}
        style={{ width: w, height: h, ...style }}
        {...rest}
      >
        <div className="card__back-inner">
          <span className="card__back-logo">S6</span>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDrop={onDrop}
      className={`
        card card-face rounded-md flex-shrink-0
        ${suitClass}
        ${small ? 'card--sm' : ''}
        ${selected ? 'card--selected' : ''}
        ${draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}
        ${className}
      `}
      style={{ width: w, height: h, ...style }}
      {...rest}
    >
      {imgOk ? (
        <img
          src={assetPath}
          alt={`${rank} of ${card.suit}`}
          draggable={false}
          className="card__art"
          onError={() => {
            console.warn(`[CardView] missing card asset: ${assetPath}`);
            setImgOk(false);
          }}
        />
      ) : (
        /* Clean text fallback — only when the image failed to load */
        <div className="card__fallback">
          <div className="card__fallback-corner card__corner--tl">
            <span className="card__rank">{rank}</span>
            <span className="card__suit">{suitSymbol}</span>
          </div>
          <div className="card__fallback-center">
            <span className="card__suit card__suit--center">{suitSymbol}</span>
          </div>
          <div className="card__fallback-corner card__corner--br">
            <span className="card__rank">{rank}</span>
            <span className="card__suit">{suitSymbol}</span>
          </div>
        </div>
      )}
    </div>
  );
}
