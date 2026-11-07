import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useSocket } from '../SocketContext';
import CardView from './CardView';
import { 
  SkipForward, Play, AlertCircle, RotateCcw, ArrowUpDown, ArrowLeft,
  ChevronLeft, ChevronRight, ArrowUp, ArrowDown, Layers
} from 'lucide-react';
import { validatePlay, canBeat, describePlay, sortHand } from '@super6/engine';
import type { Card, ValidPlay } from '@super6/shared';
import { playCardSnap, playShuffle, playCardSlide, playSuccess, playError } from '../utils/audio';

/* ── helpers ──────────────────────────────────────────────── */

function safeDescribePlay(play: any): string {
  try { return describePlay(play as ValidPlay); }
  catch { return play?.type === 'super_six' ? 'Super Six' : 'cards'; }
}

/** Position opponents around the table poker-style */
function getOpponentPositions(count: number): Array<{
  top?: string; left?: string; right?: string; bottom?: string;
  transform?: string; align: string;
}> {
  // Positions for 1–5 opponents (we are always at the bottom)
  const layouts: Record<number, Array<any>> = {
    1: [
      { top: '4px', left: '50%', transform: 'translateX(-50%)', align: 'center' },
    ],
    2: [
      { top: '4px', left: '20%', align: 'left' },
      { top: '4px', right: '20%', align: 'right' },
    ],
    3: [
      { top: '4px', left: '10%', align: 'left' },
      { top: '4px', left: '50%', transform: 'translateX(-50%)', align: 'center' },
      { top: '4px', right: '10%', align: 'right' },
    ],
    4: [
      { top: '50%', left: '4px', transform: 'translateY(-50%)', align: 'left' },
      { top: '4px', left: '25%', align: 'left' },
      { top: '4px', right: '25%', align: 'right' },
      { top: '50%', right: '4px', transform: 'translateY(-50%)', align: 'right' },
    ],
    5: [
      { top: '50%', left: '4px', transform: 'translateY(-50%)', align: 'left' },
      { top: '4px', left: '15%', align: 'left' },
      { top: '4px', left: '50%', transform: 'translateX(-50%)', align: 'center' },
      { top: '4px', right: '15%', align: 'right' },
      { top: '50%', right: '4px', transform: 'translateY(-50%)', align: 'right' },
    ],
  };
  return layouts[count] ?? layouts[1];
}

/* ── component ────────────────────────────────────────────── */

export default function Game() {
  const { socket, roomState, gameState, events, playerId } = useSocket();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  // Local hand order (card ids) — allows drag-reorder
  const [handOrder, setHandOrder] = useState<string[] | null>(null);
  const dragIdxRef = useRef<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isDealing, setIsDealing] = useState(false);
  const [isPacking, setIsPacking] = useState(false);
  const [slideTargetPos, setSlideTargetPos] = useState<{ x: string; y: string } | null>(null);
  const prevRoundRef = useRef<number | null>(null);
  const prevPlaysLengthRef = useRef<number>(0);

  useEffect(() => {
    if (gameState?.roundPlays) {
      if (gameState.roundPlays.length > prevPlaysLengthRef.current) {
        // Someone played a card
        playCardSnap();
      }
      prevPlaysLengthRef.current = gameState.roundPlays.length;
    }
  }, [gameState?.roundPlays]);

  // Real table dealer stages: idle -> cutting -> riffle -> dealing -> flipping -> revealed
  const [dealStage, setDealStage] = useState<'idle' | 'cutting' | 'riffle' | 'dealing' | 'flipping' | 'revealed'>('idle');
  const [dealtCardCount, setDealtCardCount] = useState<number>(0);

  useEffect(() => {
    if (gameState?.phase === 'round_end') {
      // Determine winner / leader position to slide cards towards
      const leader = gameState.players[gameState.leaderIndex];
      const isMe = leader?.id === playerId;
      if (isMe) {
        setSlideTargetPos({ x: '0px', y: '240px' });
      } else {
        const oppIdx = gameState.players.filter(p => p.id !== playerId).findIndex(p => p.id === leader?.id);
        const oppPos = oppIdx >= 0 ? positions[oppIdx] : null;
        if (oppPos) {
          if (oppPos.left === '50%') setSlideTargetPos({ x: '0px', y: '-220px' });
          else if (oppPos.left && parseInt(oppPos.left) <= 20) setSlideTargetPos({ x: '-200px', y: oppPos.top === '50%' ? '0px' : '-200px' });
          else if (oppPos.right) setSlideTargetPos({ x: '200px', y: oppPos.top === '50%' ? '0px' : '-200px' });
          else setSlideTargetPos({ x: '0px', y: '-200px' });
        } else {
          setSlideTargetPos({ x: '0px', y: '-200px' });
        }
      }

      // Pack the cards after 800ms
      const packTimer = setTimeout(() => {
        setIsPacking(true);
        playCardSlide();
      }, 800);

      return () => {
        clearTimeout(packTimer);
        setIsPacking(false);
        setSlideTargetPos(null);
      };
    } else {
      setIsPacking(false);
      setSlideTargetPos(null);
    }
  }, [gameState?.phase, gameState?.leaderIndex]);

  useEffect(() => {
    if (gameState?.phase === 'playing') {
      if (prevRoundRef.current === null && gameState.roundNumber === 1) {
        setDealStage('cutting');
        setDealtCardCount(0);
        playCardSlide();

        let dealInterval: ReturnType<typeof setInterval> | null = null;
        let flipTimer: ReturnType<typeof setTimeout> | null = null;
        let revealTimer: ReturnType<typeof setTimeout> | null = null;

        const riffleTimer = setTimeout(() => {
          setDealStage('riffle');
          playShuffle();
        }, 400);

        const dealStartTimer = setTimeout(() => {
          setDealStage('dealing');
          let dealt = 0;
          const totalCards = serverHand.length || 15;
          dealInterval = setInterval(() => {
            dealt++;
            setDealtCardCount(dealt);
            if (dealt % 3 === 0) playCardSlide();
            if (dealt >= totalCards) {
              if (dealInterval) clearInterval(dealInterval);
              flipTimer = setTimeout(() => {
                setDealStage('flipping');
                playCardSnap();
                revealTimer = setTimeout(() => setDealStage('revealed'), 350);
              }, 250);
            }
          }, 40);
        }, 1200);

        // Safety fallback: ensure cards are always revealed and interactive after 2.4s
        const safetyTimer = setTimeout(() => {
          setDealStage('revealed');
        }, 2400);

        return () => {
          clearTimeout(riffleTimer);
          clearTimeout(dealStartTimer);
          if (dealInterval) clearInterval(dealInterval);
          if (flipTimer) clearTimeout(flipTimer);
          if (revealTimer) clearTimeout(revealTimer);
          clearTimeout(safetyTimer);
        };
      } else {
        setDealStage('revealed');
      }
      prevRoundRef.current = gameState.roundNumber;
    } else {
      setDealStage('revealed');
    }
  }, [gameState?.roundNumber, gameState?.phase]);

  const handleLeave = () => {
    localStorage.removeItem('super6_lastRoom');
    window.location.href = '/';
  };

  if (!gameState || !roomState) {
    return <div className="flex-1 flex items-center justify-center text-slate-500">Loading game...</div>;
  }

  const me = gameState.players.find(p => p.id === playerId);
  const currentPlayer = gameState.players[gameState.currentPlayerIndex];
  const myTurn = currentPlayer?.id === playerId;
  const isPlaying = gameState.phase === 'playing';
  const serverHand: Card[] = me?.hand ?? [];

  // Reconcile local hand order with server hand (cards may have been removed after a play)
  const serverIds = new Set(serverHand.map(c => c.id));
  let orderedHand: Card[];
  if (handOrder) {
    // Keep locally ordered cards that still exist, append any new ones
    const existing = handOrder.filter(id => serverIds.has(id));
    const newIds = serverHand.filter(c => !handOrder.includes(c.id)).map(c => c.id);
    const finalOrder = [...existing, ...newIds];
    orderedHand = finalOrder.map(id => serverHand.find(c => c.id === id)!).filter(Boolean);
  } else {
    orderedHand = serverHand;
  }

  const opponents = gameState.players.filter(p => p.id !== playerId);
  const positions = getOpponentPositions(opponents.length);

  /* ── selection ───────────────────────────────────────── */
  const toggleSelection = (cardId: string) => {
    const next = new Set(selectedIds);
    if (next.has(cardId)) next.delete(cardId);
    else next.add(cardId);
    setSelectedIds(next);
  };

  const handlePlay = (cardIds?: string[]) => {
    const idsToPlay = cardIds || Array.from(selectedIds);
    if (idsToPlay.length === 0) return;
    socket.emit('play', { cardIds: idsToPlay });
    setSelectedIds(new Set());
  };
  const handleSkip = () => { socket.emit('skip'); setSelectedIds(new Set()); };
  const handleNextRound = () => socket.emit('next_round');

  const handleSortAsc = () => {
    const copy = [...serverHand];
    sortHand(copy);
    setHandOrder(copy.map(c => c.id));
    playCardSnap();
  };

  const handleSortDesc = () => {
    const copy = [...serverHand];
    copy.sort((a, b) => b.rankIndex - a.rankIndex || a.suit.localeCompare(b.suit));
    setHandOrder(copy.map(c => c.id));
    playCardSnap();
  };

  const handleGroupRanks = () => {
    const counts = new Map<string, number>();
    for (const c of serverHand) {
      counts.set(c.rank, (counts.get(c.rank) || 0) + 1);
    }
    const copy = [...serverHand];
    copy.sort((a, b) => {
      const countDiff = (counts.get(b.rank) || 0) - (counts.get(a.rank) || 0);
      if (countDiff !== 0) return countDiff;
      return a.rankIndex - b.rankIndex || a.suit.localeCompare(b.suit);
    });
    setHandOrder(copy.map(c => c.id));
    playCardSnap();
  };

  const moveSelectedCards = (direction: 'left' | 'right') => {
    if (selectedIds.size === 0) return;
    const ids = orderedHand.map(c => c.id);
    if (direction === 'left') {
      for (let i = 1; i < ids.length; i++) {
        if (selectedIds.has(ids[i]) && !selectedIds.has(ids[i - 1])) {
          const temp = ids[i];
          ids[i] = ids[i - 1];
          ids[i - 1] = temp;
        }
      }
    } else {
      for (let i = ids.length - 2; i >= 0; i--) {
        if (selectedIds.has(ids[i]) && !selectedIds.has(ids[i + 1])) {
          const temp = ids[i];
          ids[i] = ids[i + 1];
          ids[i + 1] = temp;
        }
      }
    }
    setHandOrder(ids);
    playCardSlide();
  };

  /* ── drag-and-drop table (play single card) ─────────── */
  const onTableDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
  }, []);

  const onTableDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const fromIdx = dragIdxRef.current;
    if (fromIdx !== null && orderedHand[fromIdx]) {
      handlePlay([orderedHand[fromIdx].id]);
    }
    dragIdxRef.current = null;
    setDragOverIdx(null);
  }, [orderedHand]);

  /* ── drag-and-drop reorder ──────────────────────────── */
  const onDragStart = useCallback((idx: number) => (e: React.DragEvent) => {
    dragIdxRef.current = idx;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
  }, []);

  const onDragEnter = useCallback((idx: number) => (e: React.DragEvent) => {
    e.preventDefault();
    if (dragIdxRef.current !== null && dragIdxRef.current !== idx) {
      setDragOverIdx(idx);
    }
  }, []);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);
  
  const onDragEnd = useCallback(() => {
    dragIdxRef.current = null;
    setDragOverIdx(null);
  }, []);

  const onDrop = useCallback((targetIdx: number) => (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const fromIdx = dragIdxRef.current;
    dragIdxRef.current = null;
    setDragOverIdx(null);
    if (fromIdx === null || fromIdx === targetIdx) return;
    const ids = orderedHand.map(c => c.id);
    const [moved] = ids.splice(fromIdx, 1);
    ids.splice(targetIdx, 0, moved);
    setHandOrder(ids);
    playCardSlide();
  }, [orderedHand]);

  const onContainerDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const fromIdx = dragIdxRef.current;
    dragIdxRef.current = null;
    setDragOverIdx(null);
    if (fromIdx === null) return;
    const ids = orderedHand.map(c => c.id);
    const [moved] = ids.splice(fromIdx, 1);
    ids.push(moved);
    setHandOrder(ids);
    playCardSlide();
  }, [orderedHand]);

  /* ── touch reorder (mobile) ─────────────────────────── */
  const touchIdxRef = useRef<number | null>(null);
  const touchCloneRef = useRef<HTMLDivElement | null>(null);

  const onTouchStart = useCallback((idx: number) => (e: React.TouchEvent) => {
    touchIdxRef.current = idx;
    const touch = e.touches[0];
    const el = e.currentTarget as HTMLElement;
    const clone = el.cloneNode(true) as HTMLDivElement;
    clone.style.position = 'fixed';
    clone.style.zIndex = '9999';
    clone.style.pointerEvents = 'none';
    clone.style.opacity = '0.8';
    clone.style.left = `${touch.clientX - 30}px`;
    clone.style.top = `${touch.clientY - 40}px`;
    document.body.appendChild(clone);
    touchCloneRef.current = clone;
  }, []);

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    if (touchCloneRef.current) {
      const touch = e.touches[0];
      touchCloneRef.current.style.left = `${touch.clientX - 30}px`;
      touchCloneRef.current.style.top = `${touch.clientY - 40}px`;
    }
  }, []);

  const onTouchEnd = useCallback((e: React.TouchEvent) => {
    if (touchCloneRef.current) {
      document.body.removeChild(touchCloneRef.current);
      touchCloneRef.current = null;
    }
    if (touchIdxRef.current === null) return;
    const fromIdx = touchIdxRef.current;
    // Find which card we're over
    const touch = e.changedTouches[0];
    const handContainer = document.getElementById('hand-container');
    if (!handContainer) return;
    const cards = handContainer.querySelectorAll('[data-card-idx]');
    let targetIdx = fromIdx;
    cards.forEach(card => {
      const rect = card.getBoundingClientRect();
      if (touch.clientX >= rect.left && touch.clientX <= rect.right &&
          touch.clientY >= rect.top && touch.clientY <= rect.bottom) {
        targetIdx = Number(card.getAttribute('data-card-idx'));
      }
    });
    if (fromIdx !== targetIdx) {
      const ids = orderedHand.map(c => c.id);
      const [moved] = ids.splice(fromIdx, 1);
      ids.splice(targetIdx, 0, moved);
      setHandOrder(ids);
    }
    touchIdxRef.current = null;
  }, [orderedHand]);

  /* ── validation ─────────────────────────────────────── */
  const selectedCards = orderedHand.filter(c => selectedIds.has(c.id));
  let proposedPlay: ValidPlay | null = null;
  let validationError = '';
  let canPlaySelected = false;

  if (selectedCards.length > 0) {
    proposedPlay = validatePlay(selectedCards);
    if (!proposedPlay) {
      validationError = selectedCards.length === 6
        ? 'Need exactly 3 consecutive pairs for Super Six'
        : 'Not a valid play';
    } else if (!canBeat(proposedPlay, gameState.lastPlay)) {
      validationError = "Doesn't beat the table";
    } else {
      canPlaySelected = true;
    }
  }

  /* ── render ─────────────────────────────────────────── */
  return (
    <div className="flex-1 w-full flex flex-col h-full overflow-hidden">

      {/* ═══ TABLE AREA ═══ */}
      <div className="flex-1 relative min-h-0"
        onDragOver={onTableDragOver}
        onDrop={onTableDrop}
        style={{
          background: 'radial-gradient(ellipse at center, var(--color-felt) 0%, var(--color-felt-dark) 100%)',
          boxShadow: 'inset 0 0 40px rgba(0,0,0,0.6)',
        }}
      >
        {/* Leave Room Button */}
        <button onClick={handleLeave} className="absolute top-3 left-3 z-50 p-2 bg-black/40 hover:bg-black/60 rounded-lg text-slate-300 transition" title="Leave Game">
          <ArrowLeft size={18} />
        </button>

        {/* Felt texture overlay */}
        <div className="absolute inset-0 opacity-10 pointer-events-none"
          style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'6\' height=\'6\' viewBox=\'0 0 6 6\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'%23fff\' fill-opacity=\'0.15\'%3E%3Cpath d=\'M5 0h1L0 5V4zM6 5v1H5z\'/%3E%3C/g%3E%3C/svg%3E")' }}
        />

        {/* Opponents positioned around the table (Mobbin-grade poker player pods) */}
        {opponents.map((opp, i) => {
          const pos = positions[i];
          if (!pos) return null;
          const isTurn = currentPlayer?.id === opp.id && isPlaying;
          return (
            <div
              key={opp.id}
              className="absolute z-10"
              style={{
                top: pos.top, left: pos.left, right: pos.right, bottom: pos.bottom,
                transform: pos.transform,
              }}
            >
              <div className="flex flex-col items-center gap-1.5">
                {/* Player Pod */}
                <div className={`
                  px-3 py-1.5 rounded-full flex items-center gap-2 border transition-all duration-200
                  ${isTurn
                    ? 'bg-[#1f2937] text-white border-[#3b82f6] shadow-[0_0_15px_rgba(59,130,246,0.5)] ring-1 ring-[#60a5fa]'
                    : opp.isOut
                      ? 'bg-[#111827]/70 text-[#9ca3af] border-[#374151]'
                      : 'bg-[#111827]/90 text-[#e5e7eb] border-[#374151]/80 shadow-md backdrop-blur-sm'
                  }
                `}>
                  {/* Status dot / Avatar */}
                  <div className={`w-2 h-2 rounded-full ${isTurn ? 'bg-[#3b82f6] animate-ping' : opp.isOut ? 'bg-[#9ca3af]' : 'bg-[#10b981]'}`} />
                  
                  <span className="font-semibold text-xs truncate max-w-[85px] tracking-tight">{opp.name}</span>
                  
                  {opp.isOut ? (
                    <span className="text-[10px] text-[#fbbf24] font-bold px-1.5 py-0.5 rounded bg-[#78350f]/30">#{opp.finishPosition}</span>
                  ) : (
                    <div className="flex items-center gap-1 bg-[#1f2937] px-2 py-0.5 rounded-full border border-[#374151] text-[11px] font-bold text-white">
                      <span className="text-[10px] text-[#9ca3af]">🂠</span>
                      <span>{opp.cardCount}</span>
                    </div>
                  )}
                </div>

                {/* Opponent Card Fan */}
                {!opp.isOut && opp.cardCount > 0 && (
                  <div className="flex -space-x-4 opacity-90 drop-shadow-md">
                    {Array.from({ length: Math.min(opp.cardCount, 5) }).map((_, j) => (
                      <CardView key={j} card={{ id: `back-${j}`, rank: '3', suit: 'spades', rankIndex: 0 }} faceDown small
                        style={{ transform: `rotate(${(j - Math.min(opp.cardCount, 5) / 2) * 6}deg)` }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* ═══ CENTER PILE ═══ */}
        <div className="absolute inset-0 flex items-center justify-center z-0 pointer-events-none">
          {gameState.roundPlays.length === 0 ? (
            <div className="text-green-200/30 font-bold tracking-widest uppercase text-sm border-2 border-dashed border-green-300/20 rounded-2xl px-8 py-6">
              {isPlaying && myTurn ? 'Your lead!' : 'Table Empty'}
            </div>
          ) : (
            <div className="relative" style={{ width: '280px', height: '160px' }}>
              {gameState.roundPlays.map((rp, i) => {
                const isLast = i === gameState.roundPlays.length - 1;
                const rpPlayer = gameState.players.find(p => p.id === rp.playerId);
                // Stagger cards like real throws — offset + rotation
                const baseAngle = (i * 17 + 5) % 40 - 20;
                const baseX = (i * 12 + 8) % 60 - 30;
                const baseY = (i * 9 + 4) % 40 - 20;
                // When packing at round end, collapse all offsets to (0,0) and slide towards winner
                const targetTranslate = isPacking && slideTargetPos
                  ? `translate(calc(-50% + ${slideTargetPos.x}), calc(-50% + ${slideTargetPos.y})) scale(0.6)`
                  : isPacking
                  ? `translate(-50%, -50%) scale(0.95)`
                  : `translate(-50%, -50%) translate(${baseX}px, ${baseY}px)`;

                const targetRotate = isPacking ? 0 : baseAngle;

                return (
                  <div key={i} className="absolute" style={{
                    left: '50%', top: '50%',
                    transform: targetTranslate,
                    opacity: isPacking && slideTargetPos ? 0.15 : 1,
                    transition: isPacking ? 'transform 0.8s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.8s ease-in' : 'all 0.3s ease-out',
                  }}>
                    {/* Player name label (hide when packing) */}
                    {!isPacking && (
                      <div className={`absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        isLast ? 'text-yellow-300 bg-black/50' : 'text-green-200/50'
                      }`}>
                        {rpPlayer?.name}
                      </div>
                    )}
                    {/* Played cards */}
                    <div className="flex" style={{ gap: isPacking ? '-24px' : '-4px' }}>
                      {rp.play.cards.map((c, ci) => (
                        <CardView
                          key={c.id}
                          card={c}
                          small={!isLast || isPacking}
                          style={{
                            transform: `rotate(${targetRotate + (isPacking ? 0 : ci * 3)}deg)`,
                            marginLeft: ci > 0 ? (isPacking ? '-28px' : '-8px') : '0',
                            opacity: isPacking ? 0.9 : isLast ? 1 : 0.5,
                            transition: 'all 0.4s ease-out',
                          }}
                        />
                      ))}
                    </div>
                    {/* Play description */}
                    {isLast && (
                      <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] text-emerald-300 bg-black/50 px-2 py-0.5 rounded font-bold">
                        {safeDescribePlay(rp.play)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* "Your Turn" indicator on table (Mobbin glass action pill) */}
        {myTurn && isPlaying && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
            <div className="flex items-center gap-2 bg-[#1f2937]/90 border border-[#3b82f6]/60 backdrop-blur-md px-4 py-1.5 rounded-full shadow-[0_4px_20px_rgba(59,130,246,0.35)]">
              <span className="w-2 h-2 rounded-full bg-[#3b82f6] animate-ping" />
              <span className="text-xs font-bold text-white tracking-wide uppercase">Your Turn</span>
            </div>
          </div>
        )}

        {/* ═══ OVERLAYS ═══ */}
        {/* ═══ SHUFFLE & DEAL OVERLAY ═══ */}
        {/* ═══ REALISTIC TABLE DEALER OVERLAY ═══ */}
        {dealStage !== 'revealed' && dealStage !== 'idle' && (
          <div className="absolute inset-0 z-40 flex items-center justify-center pointer-events-none">
            <div className="relative">
              {/* Stage 1: Deck Cut (Splitting the deck onto felt) */}
              {dealStage === 'cutting' && (
                <>
                  <div className="absolute animate-deck-left">
                    <CardView card={{ id: 'cut-1', rank: '3', suit: 'spades', rankIndex: 0 }} faceDown />
                  </div>
                  <div className="absolute animate-deck-right">
                    <CardView card={{ id: 'cut-2', rank: '3', suit: 'hearts', rankIndex: 0 }} faceDown />
                  </div>
                </>
              )}

              {/* Stage 2: Riffle & Interlace Shuffle */}
              {dealStage === 'riffle' && (
                <>
                  <div className="absolute animate-deck-left">
                    <CardView card={{ id: 'shuf-1', rank: '3', suit: 'spades', rankIndex: 0 }} faceDown />
                  </div>
                  <div className="absolute animate-deck-right">
                    <CardView card={{ id: 'shuf-2', rank: '3', suit: 'hearts', rankIndex: 0 }} faceDown />
                  </div>
                  {/* Subtle stacked center cards representing interlacing deck */}
                  <div className="absolute -translate-x-1/2 -translate-y-1/2 opacity-60 scale-95">
                    <CardView card={{ id: 'shuf-c', rank: '3', suit: 'diamonds', rankIndex: 0 }} faceDown />
                  </div>
                </>
              )}

              {/* Stage 3: Real Dealing Outwards to All Positions */}
              {dealStage === 'dealing' && (
                <>
                  {/* Shoe / Center deck stack */}
                  <div className="absolute -translate-x-1/2 -translate-y-1/2 shadow-2xl">
                    <CardView card={{ id: 'deck-c', rank: '3', suit: 'spades', rankIndex: 0 }} faceDown />
                  </div>

                  {/* Dealer cards shooting out round-robin to each seat */}
                  {/* To player (down) */}
                  <div
                    className="absolute animate-deal-card"
                    style={{ '--deal-tx': '0px', '--deal-ty': '220px', '--deal-rot': '0deg' } as any}
                  >
                    <CardView card={{ id: 'd-me', rank: '3', suit: 'spades', rankIndex: 0 }} faceDown />
                  </div>
                  {/* To opponents around table */}
                  {positions.map((pos, pi) => {
                    let tx = '0px';
                    let ty = '-200px';
                    let rot = '0deg';
                    if (pos.left === '10%' || (pos.left && parseInt(pos.left) < 20)) {
                      tx = '-220px'; ty = pos.top === '50%' ? '0px' : '-160px'; rot = '-20deg';
                    } else if (pos.right) {
                      tx = '220px'; ty = pos.top === '50%' ? '0px' : '-160px'; rot = '20deg';
                    }
                    return (
                      <div
                        key={pi}
                        className="absolute animate-deal-card"
                        style={{ '--deal-tx': tx, '--deal-ty': ty, '--deal-rot': rot } as any}
                      >
                        <CardView card={{ id: `d-opp-${pi}`, rank: '3', suit: 'spades', rankIndex: 0 }} faceDown small />
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        )}

        {/* ═══ ROUND END BANNER: Display who won and who starts the round (no countdown) ═══ */}
        {gameState.phase === 'round_end' && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center z-30">
            <div className="p-6 rounded-2xl border border-zinc-800 bg-[#121215] text-center max-w-sm shadow-2xl space-y-3">
              <span className="text-xs font-black uppercase tracking-widest text-emerald-400">
                Round Complete
              </span>
              <h2 className="text-2xl font-black text-white">
                {gameState.players[gameState.leaderIndex]?.name ?? 'Player'} won the round!
              </h2>
              <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800">
                <p className="text-xs text-zinc-400 font-medium">
                  Next to lead:
                </p>
                <p className="text-sm font-bold text-emerald-400 mt-0.5">
                  {gameState.players[gameState.leaderIndex]?.id === playerId
                    ? 'You start the new round!'
                    : `${gameState.players[gameState.leaderIndex]?.name} starts the new round`}
                </p>
              </div>
            </div>
          </div>
        )}

        {gameState.phase === 'game_over' && (
          <div className="absolute inset-0 bg-black/70 backdrop-blur-md flex flex-col items-center justify-center z-30">
            <h2 className="text-3xl font-bold text-white mb-5">Game Over!</h2>
            <div className="bg-slate-800 p-5 rounded-xl border border-slate-700 mb-5 min-w-[260px]">
              <h3 className="text-slate-400 text-xs font-bold uppercase tracking-wider mb-3 border-b border-slate-700 pb-2">Final Standings</h3>
              <div className="space-y-2">
                {gameState.finishOrder.map((id, i) => {
                  const p = gameState.players.find(x => x.id === id);
                  const isLoser = id === gameState.loserId;
                  return (
                    <div key={id} className={`flex justify-between items-center text-sm ${isLoser ? 'text-red-400 font-bold' : 'text-slate-200'}`}>
                      <span>{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`} {p?.name}</span>
                      {isLoser && <span className="bg-red-500/20 px-2 py-0.5 rounded text-[10px]">Loser</span>}
                    </div>
                  );
                })}
              </div>
            </div>
            <button onClick={() => socket.emit('next_round')}
              className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-2.5 px-6 rounded-lg transition">
              Play Again
            </button>
          </div>
        )}
      </div>

      {/* ═══ EVENT LOG (collapsible strip) ═══ */}
      <div className="bg-[#090d13] border-t border-[#30363d] px-3 py-1.5 flex gap-3 overflow-x-auto custom-scrollbar shrink-0 text-[11px]">
        {events.length === 0 ? (
          <span className="text-[#8b949e] italic">Game started</span>
        ) : (
          [...events].reverse().slice(0, 8).map((e, i) => (
            <span key={i} className="text-[#8b949e] whitespace-nowrap flex-shrink-0">
              {e.type === 'play' && <span className="text-[#3fb950]">▶</span>}
              {e.type === 'skip' && <span className="text-[#8b949e]">○</span>}
              {e.type === 'player_out' && <span className="text-[#d29922]">★</span>}
              {e.type === 'round_end' && <span className="text-[#58a6ff]">◆</span>}
              {' '}{e.message}
            </span>
          ))
        )}
      </div>

      {/* ═══ HAND + CONTROLS ═══ */}
      <div className="bg-[#161b22] border-t border-[#30363d] p-3 shrink-0">
        {/* Controls */}
        <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-[#f0f6fc] text-xs mr-1">Hand ({orderedHand.length})</span>
            {/* Sort & Arrange options */}
            <div className="flex items-center bg-[#21262d] border border-[#30363d] rounded p-0.5 gap-0.5">
              <button onClick={handleSortAsc} title="Sort: Low to High (3 → 2)"
                className="px-1.5 py-0.5 text-[11px] font-medium text-[#8b949e] hover:text-[#f0f6fc] hover:bg-[#30363d] rounded transition flex items-center gap-1">
                <ArrowUp size={12} /> Low
              </button>
              <button onClick={handleSortDesc} title="Sort: High to Low (2 → 3)"
                className="px-1.5 py-0.5 text-[11px] font-medium text-[#8b949e] hover:text-[#f0f6fc] hover:bg-[#30363d] rounded transition flex items-center gap-1">
                <ArrowDown size={12} /> High
              </button>
              <button onClick={handleGroupRanks} title="Group Pairs & Multiples together"
                className="px-1.5 py-0.5 text-[11px] font-medium text-[#8b949e] hover:text-[#f0f6fc] hover:bg-[#30363d] rounded transition flex items-center gap-1">
                <Layers size={12} /> Pairs
              </button>
            </div>

            {/* Quick Move Left / Right for selected cards */}
            {selectedIds.size > 0 && (
              <div className="flex items-center bg-[#21262d] border border-[#30363d] rounded p-0.5 gap-0.5">
                <button onClick={() => moveSelectedCards('left')} title="Move selected card(s) left"
                  className="px-1.5 py-0.5 text-[11px] font-medium text-[#c9d1d9] hover:text-white hover:bg-[#30363d] rounded transition flex items-center gap-0.5">
                  <ChevronLeft size={13} /> Left
                </button>
                <button onClick={() => moveSelectedCards('right')} title="Move selected card(s) right"
                  className="px-1.5 py-0.5 text-[11px] font-medium text-[#c9d1d9] hover:text-white hover:bg-[#30363d] rounded transition flex items-center gap-0.5">
                  Right <ChevronRight size={13} />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button onClick={() => setSelectedIds(new Set())} disabled={selectedIds.size === 0}
              className="px-2.5 py-1 text-xs font-medium bg-[#21262d] hover:bg-[#30363d] border border-[#30363d] disabled:opacity-30 text-[#c9d1d9] rounded transition">
              Clear
            </button>
            <button onClick={handleSkip} disabled={!myTurn || !isPlaying || gameState.lastPlay === null}
              className="flex items-center gap-1 px-3 py-1 text-xs font-semibold bg-[#21262d] hover:bg-[#30363d] border border-[#30363d] disabled:opacity-30 text-[#f0f6fc] rounded transition">
              <SkipForward size={14} /> Skip
            </button>
            <button onClick={() => handlePlay()} disabled={!myTurn || !isPlaying || !canPlaySelected}
              className="flex items-center gap-1 px-5 py-1 text-xs font-semibold bg-[#238636] hover:bg-[#2ea043] disabled:opacity-30 text-white rounded transition shadow-sm">
              <Play size={14} /> Play
            </button>
          </div>
        </div>

        {/* Validation error */}
        {validationError && selectedIds.size > 0 && myTurn && (
          <div className="mb-2 flex items-center gap-1.5 text-amber-400 text-[11px] bg-amber-900/20 px-2.5 py-1 rounded">
            <AlertCircle size={12} /> {validationError}
          </div>
        )}

        {/* Hand cards — wrapping rows + drag reorder */}
        <div
          id="hand-container"
          onDragOver={onDragOver}
          onDrop={onContainerDrop}
          className="flex flex-wrap gap-1.5 justify-center max-h-[200px] overflow-y-auto custom-scrollbar pb-1 min-h-[85px]"
        >
          {orderedHand.map((c, idx) => {
            const isDragSource = dragIdxRef.current === idx;
            const isTarget = dragOverIdx === idx && !isDragSource;

            const isBeforeDealing = dealStage === 'cutting' || dealStage === 'riffle';
            const isDealtSoFar = dealStage === 'revealed' || dealStage === 'flipping' || (dealStage === 'dealing' && idx < dealtCardCount);
            const isCardFaceDown = dealStage !== 'revealed';

            if (isBeforeDealing || !isDealtSoFar) {
              return null;
            }

            return (
              <div
                key={c.id}
                data-card-idx={idx}
                className={`relative hand-card-wrapper cursor-grab active:cursor-grabbing select-none transition-all duration-150 ${
                  isTarget ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-black scale-105 z-10' : ''
                } ${isDragSource ? 'opacity-30 scale-95' : 'opacity-100'}`}
                draggable={dealStage === 'revealed'}
                onDragStart={onDragStart(idx)}
                onDragEnter={onDragEnter(idx)}
                onDragOver={onDragOver}
                onDragEnd={onDragEnd}
                onDrop={onDrop(idx)}
                onTouchStart={onTouchStart(idx)}
                onTouchMove={onTouchMove}
                onTouchEnd={onTouchEnd}
              >
                <CardView
                  card={c}
                  faceDown={isCardFaceDown}
                  selected={dealStage === 'revealed' && selectedIds.has(c.id)}
                  onClick={() => dealStage === 'revealed' && toggleSelection(c.id)}
                  draggable={false}
                />
              </div>
            );
          })}
          {orderedHand.length === 0 && me?.isOut && (
            <div className="w-full text-center py-4 text-slate-500 font-bold uppercase tracking-widest text-xs">
              You finished #{me.finishPosition}!
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
