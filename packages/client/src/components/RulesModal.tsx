import React from 'react';
import { X, Flame, Shield, HelpCircle, Trophy } from 'lucide-react';
import CardView from './CardView';
import type { Card } from '@super6/shared';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];

// Helper to construct Card objects for CardView
function makeCard(rank: string, suit: 'spades' | 'hearts' | 'clubs' | 'diamonds', id: string): Card {
  const rankIndex = RANKS.indexOf(rank);
  return {
    id,
    suit,
    rank: rank as any,
    rankIndex: rankIndex >= 0 ? rankIndex : 0,
  };
}

interface RankingItemProps {
  rankNumber: number;
  title: string;
  badge?: string;
  cards: Card[];
  description: string;
}

function RankingItem({ rankNumber, title, badge, cards, description }: RankingItemProps) {
  return (
    <div
      className="rounded-xl p-4 flex flex-col justify-between border"
      style={{
        background: '#131316',
        borderColor: badge ? 'rgba(16, 185, 129, 0.4)' : '#27272a',
        boxShadow: badge ? '0 0 20px rgba(16, 185, 129, 0.08)' : 'none',
      }}
    >
      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <span
              className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0"
              style={{
                background: badge ? '#10b981' : '#27272a',
                color: '#ffffff',
              }}
            >
              {rankNumber}
            </span>
            <h3 className="font-extrabold text-sm text-white tracking-wide">{title}</h3>
          </div>
          {badge && (
            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
              <Flame size={11} /> {badge}
            </span>
          )}
        </div>

        {/* Card Row using the exact same CardView component */}
        <div className="flex items-center gap-1.5 py-1 mb-2.5 overflow-x-auto custom-scrollbar">
          {cards.map(c => (
            <CardView key={c.id} card={c} small={false} />
          ))}
        </div>
      </div>

      <p className="text-xs leading-relaxed text-zinc-400">
        {description}
      </p>
    </div>
  );
}

export default function RulesModal({ open, onClose }: RulesModalProps) {
  if (!open) return null;

  const rankings: RankingItemProps[] = [
    {
      rankNumber: 1,
      title: 'Super Six',
      badge: 'Trump Hand',
      cards: [
        makeCard('8', 'spades', 'r-s1'),
        makeCard('8', 'hearts', 'r-s2'),
        makeCard('9', 'clubs', 'r-s3'),
        makeCard('9', 'diamonds', 'r-s4'),
        makeCard('10', 'spades', 'r-s5'),
        makeCard('10', 'hearts', 'r-s6'),
      ],
      description:
        'The ultimate trump play! Exactly 6 cards forming 3 consecutive pairs (e.g. 8-8, 9-9, 10-10). A Super Six beats ANY Set on the table regardless of count or rank.',
    },
    {
      rankNumber: 2,
      title: 'Six of a Kind (or 5+)',
      cards: [
        makeCard('K', 'spades', 'r-k1'),
        makeCard('K', 'hearts', 'r-k2'),
        makeCard('K', 'clubs', 'r-k3'),
        makeCard('K', 'diamonds', 'r-k4'),
        makeCard('K', 'spades', 'r-k5'),
        makeCard('K', 'hearts', 'r-k6'),
      ],
      description:
        'Available in multi-deck play. 5 or 6 cards of the identical rank. Can only be beaten by another set with the same card count and higher rank, or trumped by a Super Six.',
    },
    {
      rankNumber: 3,
      title: 'Four of a Kind (Quads)',
      cards: [
        makeCard('A', 'spades', 'r-q1'),
        makeCard('A', 'hearts', 'r-q2'),
        makeCard('A', 'clubs', 'r-q3'),
        makeCard('A', 'diamonds', 'r-q4'),
      ],
      description:
        'Four cards of identical rank. Beats any lower quad. Can only be beaten by a higher-ranked quad or a Super Six.',
    },
    {
      rankNumber: 4,
      title: 'Three of a Kind (Triples)',
      cards: [
        makeCard('J', 'spades', 'r-t1'),
        makeCard('J', 'hearts', 'r-t2'),
        makeCard('J', 'clubs', 'r-t3'),
      ],
      description:
        'Three cards of the identical rank. Must be beaten by another triple of higher rank, or a Super Six.',
    },
    {
      rankNumber: 5,
      title: 'Pair',
      cards: [
        makeCard('Q', 'hearts', 'r-p1'),
        makeCard('Q', 'diamonds', 'r-p2'),
      ],
      description:
        'Two cards of equal rank. Can only be beaten by a pair of higher rank (e.g., K-K beats Q-Q), or trumped by a Super Six.',
    },
    {
      rankNumber: 6,
      title: 'Single Card',
      cards: [makeCard('2', 'spades', 'r-sg1')],
      description:
        'Any single card. Subsequent players must throw a strictly higher single card. Rank order: 3 is lowest, 2 is highest.',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5" onClick={onClose}>
      <div className="absolute inset-0 bg-black/85 backdrop-blur-md" />

      <div
        className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl overflow-hidden border shadow-2xl"
        style={{
          background: '#09090b',
          borderColor: '#27272a',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header Banner */}
        <div
          className="p-5 sm:p-6 border-b flex items-start justify-between shrink-0"
          style={{
            background: '#121215',
            borderColor: '#27272a',
          }}
        >
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg">♠ ♥ ♣ ♦</span>
              <span className="text-xs font-bold tracking-widest text-emerald-400 uppercase">
                Official Rulebook & Specification
              </span>
            </div>
            <h2 className="font-extrabold text-2xl sm:text-3xl text-white tracking-tight mt-1">
              SUPER 6 <span className="text-emerald-400">HAND RANKINGS & RULES</span>
            </h2>
            <p className="text-xs sm:text-sm mt-1 text-zinc-400">
              The real-time multiplayer shedding card game for 2–6 players.
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-zinc-800 text-zinc-400 hover:text-white transition"
            title="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-8 custom-scrollbar flex-1">
          {/* Card Strength Banner */}
          <div
            className="rounded-xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{
              background: '#121215',
              borderColor: '#27272a',
            }}
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Card Rank Order (Lowest ➔ Highest)
              </p>
              <p className="text-xs text-zinc-400">
                3 is the lowest card in the deck. <strong className="text-white">2 is the highest card</strong> (above Ace).
              </p>
            </div>
            <div className="flex flex-wrap gap-1 items-center">
              {RANKS.map((r, i) => (
                <span
                  key={r}
                  className={`inline-flex items-center justify-center font-bold text-xs px-2 py-1 rounded border ${
                    r === '2'
                      ? 'bg-emerald-500 text-black border-emerald-400 font-black'
                      : 'bg-zinc-800 text-zinc-200 border-zinc-700'
                  }`}
                >
                  {r}
                  {i < RANKS.length - 1 && <span className="text-zinc-500 text-[10px] ml-1">›</span>}
                </span>
              ))}
            </div>
          </div>

          {/* Section 1: Poster Hand Rankings */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <Trophy size={16} className="text-emerald-400" />
              <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-300">
                Hand Rankings (High to Low)
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rankings.map(item => (
                <RankingItem key={item.rankNumber} {...item} />
              ))}
            </div>
          </div>

          {/* Section 2: Full Detailed Rules Specification */}
          <div className="space-y-4 pt-2 border-t border-zinc-800">
            <div className="flex items-center gap-2 mb-1">
              <Shield size={16} className="text-emerald-400" />
              <h3 className="text-xs font-bold uppercase tracking-widest text-zinc-300">
                Comprehensive Rules & Game Mechanics
              </h3>
            </div>

            {/* Grid of Rule Sections */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Objective & Setup */}
              <div className="p-4 rounded-xl border border-zinc-800 bg-[#121215] space-y-2 text-xs">
                <h4 className="font-bold text-sm text-white">Objective & Setup</h4>
                <ul className="space-y-1.5 text-zinc-400">
                  <li>• <strong className="text-zinc-200">Players:</strong> 2 to 6 players (human or bots).</li>
                  <li>• <strong className="text-zinc-200">Decks:</strong> 2 to 4 standard 52-card decks combined. No jokers.</li>
                  <li>• <strong className="text-zinc-200">Deal:</strong> Cards are dealt equally to all players at the start of each round. Any leftover cards are set aside face-down.</li>
                  <li>• <strong className="text-zinc-200">Goal:</strong> Shed all cards from your hand. The last player holding cards is the <span className="text-red-400 font-bold">Loser</span>.</li>
                </ul>
              </div>

              {/* Beating Mechanics */}
              <div className="p-4 rounded-xl border border-zinc-800 bg-[#121215] space-y-2 text-xs">
                <h4 className="font-bold text-sm text-white">Beating the Table</h4>
                <ul className="space-y-1.5 text-zinc-400">
                  <li>• <strong className="text-zinc-200">Leading:</strong> The round leader may play any legal Set or Super Six.</li>
                  <li>• <strong className="text-zinc-200">Matching Count:</strong> To beat a Set, you must play a Set with the <em>exact same number of cards</em> and a strictly higher rank (e.g. 3 Jacks beat 3 Tens).</li>
                  <li>• <strong className="text-zinc-200">Trump Power:</strong> Any <strong className="text-emerald-400">Super Six</strong> can beat ANY Set (singles, pairs, triples, quads, or 5/6 of a kind).</li>
                  <li>• <strong className="text-zinc-200">Beating Super Six:</strong> A Super Six on the table can only be beaten by a higher-strength Super Six.</li>
                </ul>
              </div>

              {/* Super Six Hierarchy */}
              <div className="p-4 rounded-xl border border-zinc-800 bg-[#121215] space-y-2 text-xs">
                <h4 className="font-bold text-sm text-white">Super Six Sequence Strengths</h4>
                <p className="text-zinc-400">
                  A Super Six consists of 3 consecutive ranks with 2 cards each. Ranked from lowest to highest:
                </p>
                <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800 font-mono text-[11px] text-emerald-400 space-y-0.5">
                  <p>3-4-5 &lt; 4-5-6 &lt; 5-6-7 &lt; 6-7-8 &lt; 7-8-9 &lt; 8-9-10 &lt; 9-10-J &lt; 10-J-Q &lt; J-Q-K &lt; Q-K-A &lt; 2-3-4 &lt; <span className="text-amber-400 font-bold">A-2-3 (Highest)</span></p>
                </div>
                <p className="text-[11px] text-zinc-500">
                  * Note: K-A-2 is NOT a valid wrap-around. Only 2-3-4 and A-2-3 wrap.
                </p>
              </div>

              {/* Round Flow & Turn Rules */}
              <div className="p-4 rounded-xl border border-zinc-800 bg-[#121215] space-y-2 text-xs">
                <h4 className="font-bold text-sm text-white">Turn Flow & Next Game</h4>
                <ul className="space-y-1.5 text-zinc-400">
                  <li>• Play proceeds <strong className="text-zinc-200">clockwise</strong>. On your turn, play a beating card combination or <strong className="text-zinc-200">Skip</strong>.</li>
                  <li>• If you have no valid plays that can beat the table, the game will automatically skip your turn.</li>
                  <li>• When all other players skip in succession, the table clears. The player who made the last play wins the round and <strong className="text-zinc-200">leads the next round</strong>.</li>
                  <li>• When a game finishes, the loser deals next, and the player clockwise from the loser leads the first round.</li>
                </ul>
              </div>
            </div>

            {/* Quick Controls Info */}
            <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-950/20 flex items-start gap-3 text-xs">
              <HelpCircle size={18} className="text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h5 className="font-bold text-emerald-300 mb-1">In-Game Controls & Features</h5>
                <p className="text-zinc-300 leading-relaxed">
                  • <strong>Single Card Throw:</strong> In single card rounds, drag a card directly onto the green felt table to throw it instantly.<br />
                  • <strong>Hand Sorting:</strong> Click and drag cards horizontally to reorder your hand as you like, or tap the <span className="font-mono font-bold">↕ Sort</span> button to group by rank.<br />
                  • <strong>Multiple Selection:</strong> Click cards to select pairs, triples, or a Super Six, then tap the Play button.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className="p-4 border-t flex items-center justify-between shrink-0"
          style={{
            background: '#121215',
            borderColor: '#27272a',
          }}
        >
          <span className="text-xs text-zinc-500 hidden sm:inline">
            Super 6 Official Rules & Hand Hierarchy
          </span>
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl font-bold text-sm bg-emerald-500 hover:bg-emerald-400 text-black transition ml-auto"
          >
            Close Rulebook
          </button>
        </div>
      </div>
    </div>
  );
}
