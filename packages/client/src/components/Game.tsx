import React, { useState, useCallback, useRef, useEffect, Component, ErrorInfo, ReactNode } from 'react';
import { useSocket } from '../SocketContext';
import CardView from './CardView';
import { validatePlay, canBeat, describePlay, sortHand } from '@super6/engine';
import type { Card, ValidPlay } from '@super6/shared';
import { playCardSnap, playShuffle, playCardSlide, playSuccess, playError, playWin, playLoss, playTimerWarning } from '../utils/audio';

/* ── Error Boundary ──────────────────────────────────────────── */

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class GameErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: ReactNode; fallback?: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Game Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-8 bg-void">
          <div className="panel border border-glass-muted rounded-xl p-6 max-w-md text-center">
            <div className="w-12 h-12 rounded-full bg-crimson/20 border border-crimson/40 flex items-center justify-center mx-auto mb-4">
              <span className="text-xl font-bold text-crimson">!</span>
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Something went wrong</h2>
            <p className="text-muted text-sm mb-6">
              {this.state.error?.message || 'An unexpected error occurred in the game.'}
            </p>
            <button
              onClick={() => this.setState({ hasError: false, error: null })}
              className="btn btn-primary flex items-center gap-2 mx-auto"
            >
              <span className="font-bold">⇋</span> Try Again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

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

function GameComponent() {
  const { socket, roomState, gameState, events, playerId } = useSocket();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [handOrder, setHandOrder] = useState<string[] | null>(null);
  const dragIdxRef = useRef<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const timerWarnedRef = useRef<Set<number>>(new Set());
  const [isDealing, setIsDealing] = useState(false);
  const [isPacking, setIsPacking] = useState(false);
  const [slideTargetPos, setSlideTargetPos] = useState<{ x: string; y: string } | null>(null);
  const prevRoundRef = useRef<number | null>(null);
  const prevPlaysLengthRef = useRef<number>(0);

  useEffect(() => {
    if (gameState?.roundPlays) {
      if (gameState.roundPlays.length > prevPlaysLengthRef.current) {
        playCardSnap();
      }
      prevPlaysLengthRef.current = gameState.roundPlays.length;
    }
  }, [gameState?.roundPlays]);

  const currentPlayer = gameState?.players[gameState?.currentPlayerIndex ?? 0];
  const myTurn = currentPlayer?.id === playerId;
  const isPlaying = gameState?.phase === 'playing';

  useEffect(() => {
    if (!gameState) return;

    if (gameState.phase === 'game_over') {
      const isWinner = gameState.loserId !== playerId;
      if (isWinner) playWin();
      else playLoss();
    }

    if (gameState.phase === 'round_end' && prevRoundRef.current !== gameState.roundNumber) {
      const isLeader = gameState.leaderIndex >= 0 && gameState.players[gameState.leaderIndex]?.id === playerId;
      if (isLeader) playSuccess();
    }
  }, [gameState?.phase, gameState?.roundNumber, gameState?.leaderIndex, playerId]);

  useEffect(() => {
    if (!gameState || gameState.phase !== 'playing' || !myTurn) {
      timerWarnedRef.current.clear();
      return;
    }

    const lastPlay = gameState.roundPlays[gameState.roundPlays.length - 1];
    if (!lastPlay) return;

    const turnStartTime = new Date(lastPlay.timestamp).getTime();
    const elapsed = Date.now() - turnStartTime;
    const remaining = Math.max(0, 30 - Math.floor(elapsed / 1000));

    if (remaining <= 5 && remaining > 0 && !timerWarnedRef.current.has(remaining)) {
      timerWarnedRef.current.add(remaining);
      playTimerWarning();
    }
  }, [gameState?.phase, myTurn, gameState?.roundPlays]);

  const [dealStage, setDealStage] = useState<'idle' | 'cutting' | 'riffle' | 'dealing' | 'flipping' | 'revealed'>('idle');
  const [dealtCardCount, setDealtCardCount] = useState<number>(0);

  useEffect(() => {
    if (gameState?.phase === 'round_end') {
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
    return <div className="flex-1 flex items-center justify-center text-muted">Loading game...</div>;
  }

  const me = gameState.players.find(p => p.id === playerId);
  const serverHand: Card[] = me?.hand ?? [];

  const serverIds = new Set(serverHand.map(c => c.id));
  let orderedHand: Card[];
  if (handOrder) {
    const existing = handOrder.filter(id => serverIds.has(id));
    const newIds = serverHand.filter(c => !handOrder.includes(c.id)).map(c => c.id);
    const finalOrder = [...existing, ...newIds];
    orderedHand = finalOrder.map(id => serverHand.find(c => c.id === id)!).filter(Boolean);
  } else {
    orderedHand = serverHand;
  }

  const opponents = gameState.players.filter(p => p.id !== playerId);
  const positions = getOpponentPositions(opponents.length);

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
    setTimeout(() => playSuccess(), 100);
  };
  const handleSkip = () => { socket.emit('skip'); setSelectedIds(new Set()); playCardSlide(); };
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

  useEffect(() => {
    if (validationError && selectedIds.size > 0 && myTurn) {
      playError();
    }
  }, [validationError, selectedIds.size, myTurn]);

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
        <button onClick={handleLeave} className="absolute top-3 left-3 z-50 px-2 py-1 bg-void/40 hover:bg-void/60 rounded-lg text-muted transition text-xs font-medium" title="Leave Game">
          Leave
        </button>

        {/* Felt texture overlay */}
        <div className="absolute inset-0 opacity-10 pointer-events-none"
          style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'6\' height=\'6\' viewBox=\'0 0 6 6\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'%23fff\' fill-opacity=\'0.15\'%3E%3Cpath d=\'M5 0h1L0 5V4zM6 5v1H5z\'/%3E%3C/g%3E%3C/svg%3E")' }}
        />

        {/* Opponents positioned around the table */}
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
                    ? 'bg-glass text-white border-cyan shadow-[0_0_15px_rgba(0,229,255,0.5)] ring-1 ring-cyan/40'
                    : opp.isOut
                      ? 'bg-ink/70 text-muted border-glass-muted'
                      : 'bg-ink/90 text-white border-glass-muted/80 shadow-md backdrop-blur-sm'
                  }
                `}>
                  <div className={`w-2 h-2 rounded-full ${isTurn ? 'bg-cyan animate-ping' : opp.isOut ? 'bg-muted' : 'bg-mint'}`} />

                  <span className="font-semibold text-xs truncate max-w-[85px] tracking-tight">{opp.name}</span>

                  {opp.isOut ? (
                    <span className="text-[10px] text-gold font-bold px-1.5 py-0.5 rounded bg-gold/10 border border-gold/20">
                      #{opp.finishPosition}
                    </span>
                  ) : (
                    <div className="flex items-center gap-1 bg-ink px-2 py-0.5 rounded-full border border-glass-muted text-[11px] font-bold text-white">
                      <span className="text-[10px] text-muted">Cards</span>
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
            <div className="text-mint/30 font-bold tracking-widest uppercase text-sm border-2 border-dashed border-mint/20 rounded-2xl px-8 py-6">
              {isPlaying && myTurn ? 'Your lead!' : 'Table Empty'}
            </div>
          ) : (
            <div className="relative" style={{ width: '280px', height: '160px' }}>
              {gameState.roundPlays.map((rp, i) => {
                const isLast = i === gameState.roundPlays.length - 1;
                const rpPlayer = gameState.players.find(p => p.id === rp.playerId);
                const baseAngle = (i * 17 + 5) % 40 - 20;
                const baseX = (i * 12 + 8) % 60 - 30;
                const baseY = (i * 9 + 4) % 40 - 20;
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
                    {!isPacking && (
                      <div className={`absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        isLast ? 'text-gold bg-void/80' : 'text-mint/50'
                      }`}>
                        {rpPlayer?.name}
                      </div>
                    )}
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
                    {isLast && (
                      <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] text-mint bg-void/80 px-2 py-0.5 rounded font-bold">
                        {safeDescribePlay(rp.play)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* "Your Turn" indicator */}
        {myTurn && isPlaying && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
            <div className="flex items-center gap-2 bg-ink/90 border border-cyan/60 backdrop-blur-md px-4 py-1.5 rounded-full shadow-[0_4px_20px_rgba(0,229,255,0.35)]">
              <span className="w-2 h-2 rounded-full bg-cyan animate-ping" />
              <span className="text-xs font-bold text-white tracking-wide uppercase">Your Turn</span>
            </div>
          </div>
        )}

        {/* ═══ SHUFFLE & DEAL OVERLAY ═══ */}
        {dealStage !== 'revealed' && dealStage !== 'idle' && (
          <div className="absolute inset-0 z-40 flex items-center justify-center pointer-events-none">
            <div className="relative">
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

              {dealStage === 'riffle' && (
                <>
                  <div className="absolute animate-deck-left">
                    <CardView card={{ id: 'shuf-1', rank: '3', suit: 'spades', rankIndex: 0 }} faceDown />
                  </div>
                  <div className="absolute animate-deck-right">
                    <CardView card={{ id: 'shuf-2', rank: '3', suit: 'hearts', rankIndex: 0 }} faceDown />
                  </div>
                  <div className="absolute -translate-x-1/2 -translate-y-1/2 opacity-60 scale-95">
                    <CardView card={{ id: 'shuf-c', rank: '3', suit: 'diamonds', rankIndex: 0 }} faceDown />
                  </div>
                </>
              )}

              {dealStage === 'dealing' && (
                <>
                  <div className="absolute -translate-x-1/2 -translate-y-1/2 shadow-2xl">
                    <CardView card={{ id: 'deck-c', rank: '3', suit: 'spades', rankIndex: 0 }} faceDown />
                  </div>

                  <div
                    className="absolute animate-deal-card"
                    style={{ '--deal-tx': '0px', '--deal-ty': '220px', '--deal-rot': '0deg' } as any}
                  >
                    <CardView card={{ id: 'd-me', rank: '3', suit: 'spades', rankIndex: 0 }} faceDown />
                  </div>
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

        {/* ═══ ROUND END BANNER ═══ */}
        {gameState.phase === 'round_end' && (
          <div className="absolute inset-0 bg-void/60 backdrop-blur-sm flex flex-col items-center justify-center z-30">
            <div className="panel border border-glass-muted p-6 rounded-2xl text-center max-w-sm shadow-2xl space-y-3">
              <span className="text-xs font-black uppercase tracking-widest text-mint">
                Round Complete
              </span>
              <h2 className="text-2xl font-black text-white">
                {gameState.players[gameState.leaderIndex]?.name ?? 'Player'} won the round!
              </h2>
              <div className="panel border border-glass-muted p-3 rounded-xl">
                <p className="text-xs text-muted font-medium">
                  Next to lead:
                </p>
                <p className="text-sm font-bold text-mint mt-0.5">
                  {gameState.players[gameState.leaderIndex]?.id === playerId
                    ? 'You start the new round!'
                    : `${gameState.players[gameState.leaderIndex]?.name} starts the new round`}
                </p>
              </div>
            </div>
          </div>
        )}

        {gameState.phase === 'game_over' && (
          <div className="absolute inset-0 bg-void/70 backdrop-blur-md flex flex-col items-center justify-center z-30">
            <h2 className="text-3xl font-bold text-white mb-5">Game Over!</h2>
            <div className="panel border border-glass-muted p-5 rounded-xl mb-5 min-w-[260px]">
              <h3 className="text-muted text-xs font-bold uppercase tracking-wider mb-3 border-b border-glass-muted pb-2">Final Standings</h3>
              <div className="space-y-2">
                {gameState.finishOrder.map((id, i) => {
                  const p = gameState.players.find(x => x.id === id);
                  const isLoser = id === gameState.loserId;
                  return (
                    <div key={id} className={`flex justify-between items-center text-sm ${isLoser ? 'text-crimson font-bold' : 'text-white'}`}>
                      <span>{i === 0 ? '1st' : i === 1 ? '2nd' : i === 2 ? '3rd' : `${i + 1}.`} {p?.name}</span>
                      {isLoser && <span className="bg-crimson/20 border border-crimson/30 px-2 py-0.5 rounded text-[10px] text-crimson font-bold">Loser</span>}
                    </div>
                  );
                })}
              </div>
            </div>
            <button onClick={() => socket.emit('next_round')}
              className="btn btn-primary py-2.5 px-6 rounded-lg">
              Play Again
            </button>
          </div>
        )}
      </div>

      {/* ═══ EVENT LOG ═══ */}
      <div className="bg-void border-t border-glass-muted px-3 py-1.5 flex gap-3 overflow-x-auto custom-scrollbar shrink-0 text-[11px]">
        {events.length === 0 ? (
          <span className="text-muted italic">Game started</span>
        ) : (
          [...events].reverse().slice(0, 8).map((e, i) => (
            <span key={i} className="text-muted whitespace-nowrap flex-shrink-0">
              {e.type === 'play' && <span className="text-mint">PLAY</span>}
              {e.type === 'skip' && <span className="text-muted">SKIP</span>}
              {e.type === 'player_out' && <span className="text-gold">OUT</span>}
              {e.type === 'round_end' && <span className="text-cyan">ROUND</span>}
              {' '}{e.message}
            </span>
          ))
        )}
      </div>

      {/* ═══ HAND + CONTROLS ═══ */}
      <div className="bg-ink border-t border-glass-muted p-3 shrink-0">
        {/* Controls */}
        <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-white text-xs mr-1">Hand ({orderedHand.length})</span>
            <div className="flex items-center panel border border-glass-muted rounded p-0.5 gap-0.5">
              <button onClick={handleSortAsc} title="Sort: Low to High (3 → 2)"
                className="btn btn-ghost px-1.5 py-0.5 text-[11px] font-medium flex items-center gap-1">
                Low
              </button>
              <button onClick={handleSortDesc} title="Sort: High to Low (2 → 3)"
                className="btn btn-ghost px-1.5 py-0.5 text-[11px] font-medium flex items-center gap-1">
                High
              </button>
              <button onClick={handleGroupRanks} title="Group Pairs & Multiples together"
                className="btn btn-ghost px-1.5 py-0.5 text-[11px] font-medium flex items-center gap-1">
                Pairs
              </button>
            </div>

            {selectedIds.size > 0 && (
              <div className="flex items-center panel border border-glass-muted rounded p-0.5 gap-0.5">
                <button onClick={() => moveSelectedCards('left')} title="Move selected card(s) left"
                  className="btn btn-ghost px-1.5 py-0.5 text-[11px] font-medium flex items-center gap-0.5">
                  Left
                </button>
                <button onClick={() => moveSelectedCards('right')} title="Move selected card(s) right"
                  className="btn btn-ghost px-1.5 py-0.5 text-[11px] font-medium flex items-center gap-0.5">
                  Right
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button onClick={() => setSelectedIds(new Set())} disabled={selectedIds.size === 0}
              className="btn btn-ghost px-2.5 py-1 text-xs font-medium disabled:opacity-30">
              Clear
            </button>
            <button onClick={handleSkip} disabled={!myTurn || !isPlaying || gameState.lastPlay === null}
              className="btn btn-ghost px-3 py-1 text-xs font-semibold flex items-center gap-1 disabled:opacity-30">
              Skip
            </button>
            <button onClick={() => handlePlay()} disabled={!myTurn || !isPlaying || !canPlaySelected}
              className="btn btn-primary px-5 py-1 text-xs font-semibold flex items-center gap-1 disabled:opacity-30">
              Play
            </button>
          </div>
        </div>

        {/* Validation error */}
        {validationError && selectedIds.size > 0 && myTurn && (
          <div className="mb-2 flex items-center gap-1.5 text-gold text-[11px] panel border border-gold/30 bg-gold/10 px-2.5 py-1 rounded">
            <span className="text-[10px] font-bold">!</span> {validationError}
          </div>
        )}

        {/* Hand cards */}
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
                  isTarget ? 'ring-2 ring-mint ring-offset-2 ring-offset-void scale-105 z-10' : ''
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
            <div className="w-full text-center py-4 text-muted font-bold uppercase tracking-widest text-xs">
              You finished #{me.finishPosition}!
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Error Boundary Wrapper & Export ──────────────────────── */

function GameContent() {
  return (
    <GameErrorBoundary>
      <GameComponent />
    </GameErrorBoundary>
  );
}

export default GameContent;