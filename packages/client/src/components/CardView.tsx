import React from 'react';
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

const RANK_DISPLAY: Record<string, string> = {
  '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
  '10': '10', J: 'J', Q: 'Q', K: 'K', A: 'A', '2': '2',
};

// Rich vector SVGs for crisp, bold, dark, instantly recognizable suits
function SuitIcon({ suit, size = 14, isRed = false }: { suit: string; size?: number; isRed?: boolean }) {
  const fill = isRed ? '#ef4444' : '#18181b';

  switch (suit) {
    case 'hearts':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill={fill}>
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      );
    case 'diamonds':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill={fill}>
          <path d="M12 2L3.5 12 12 22l8.5-10L12 2z" />
        </svg>
      );
    case 'clubs':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill={fill}>
          <path d="M19 10.5c0-1.93-1.57-3.5-3.5-3.5-.34 0-.67.05-.98.15C14.8 6.47 15 5.76 15 5c0-2.21-1.79-4-4-4S7 2.79 7 5c0 .76.2 1.47.48 2.15-.31-.1-.64-.15-.98-.15-1.93 0-3.5 1.57-3.5 3.5 0 1.61 1.09 2.96 2.58 3.36-.05.21-.08.42-.08.64 0 1.48.8 2.77 2 3.46V21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-3.04c1.2-.69 2-1.98 2-3.46 0-.22-.03-.43-.08-.64 1.49-.4 2.58-1.75 2.58-3.36z" />
        </svg>
      );
    case 'spades':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill={fill}>
          <path d="M12 2C9 7 4 9 4 14c0 3.31 2.69 6 6 6 .57 0 1.11-.09 1.62-.25L10 22h4l-1.62-2.25c.51.16 1.05.25 1.62.25 3.31 0 6-2.69 6-6 0-5-5-7-8-12z" />
        </svg>
      );
  }
}

export default function CardView({
  card, selected, onClick, className = '', faceDown, small,
  draggable, onDragStart, onDragEnter, onDragOver, onDragEnd, onDrop, style,
  ...rest
}: CardProps) {
  const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
  const rank = RANK_DISPLAY[card.rank] ?? card.rank;

  const w = small ? 40 : 56;
  const h = small ? 58 : 80;

  if (faceDown) {
    return (
      <div
        className={`rounded-md flex-shrink-0 ${className}`}
        style={{
          width: w,
          height: h,
          background: 'linear-gradient(135deg, #18181b 0%, #09090b 100%)',
          border: '1px solid #3f3f46',
          boxShadow: '0 4px 10px rgba(0,0,0,0.6)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          ...style,
        }}
        {...rest}
      >
        <div
          style={{
            width: '72%',
            height: '72%',
            border: '1px solid #27272a',
            borderRadius: 4,
            background: 'repeating-linear-gradient(45deg, #18181b, #18181b 3px, #121215 3px, #121215 6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span style={{ color: '#52525b', fontWeight: 800, fontSize: small ? 8 : 11 }}>S6</span>
        </div>
      </div>
    );
  }

  const textColor = isRed ? '#dc2626' : '#09090b'; // Bold crisp red or pure dark black

  return (
    <div
      onClick={onClick}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDrop={onDrop}
      className={`relative rounded-md flex-shrink-0 ${draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'} ${className}`}
      style={{
        width: w,
        height: h,
        background: '#ffffff',
        border: selected ? '2px solid #10b981' : '1px solid #cbd5e1',
        boxShadow: selected
          ? '0 0 0 2px rgba(16,185,129,0.5), 0 6px 16px rgba(0,0,0,0.4)'
          : '0 2px 6px rgba(0,0,0,0.25)',
        transform: selected ? 'translateY(-8px)' : undefined,
        transition: 'transform 150ms ease, box-shadow 150ms ease, border-color 150ms ease',
        userSelect: 'none',
        ...style,
      }}
      {...rest}
    >
      {/* Top-left corner */}
      <div
        style={{
          position: 'absolute',
          top: 2,
          left: 3,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          lineHeight: 1,
          color: textColor,
          pointerEvents: 'none',
        }}
      >
        <span style={{ fontWeight: 800, fontSize: small ? 9 : 12, letterSpacing: '-0.5px' }}>{rank}</span>
        <div style={{ marginTop: 1 }}>
          <SuitIcon suit={card.suit} size={small ? 8 : 11} isRed={isRed} />
        </div>
      </div>

      {/* Center prominent dark suit symbol */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          opacity: 0.85, // Bold, dark, and clear
        }}
      >
        <SuitIcon suit={card.suit} size={small ? 20 : 28} isRed={isRed} />
      </div>

      {/* Bottom-right rotated corner */}
      <div
        style={{
          position: 'absolute',
          bottom: 2,
          right: 3,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          lineHeight: 1,
          color: textColor,
          transform: 'rotate(180deg)',
          pointerEvents: 'none',
        }}
      >
        <span style={{ fontWeight: 800, fontSize: small ? 9 : 12, letterSpacing: '-0.5px' }}>{rank}</span>
        <div style={{ marginTop: 1 }}>
          <SuitIcon suit={card.suit} size={small ? 8 : 11} isRed={isRed} />
        </div>
      </div>
    </div>
  );
}
