import React from 'react';
import CardView from './CardView';
import type { Card } from '@super6/shared';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];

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
    <div className="panel border border-glass-muted p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
      <div className="flex items-start gap-3 sm:w-[52%]">
        <span className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 bg-glass text-cyan border border-glass-muted">
          {rankNumber}
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-medium text-white">{title}</h3>
            {badge && (
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-crimson/20 text-crimson border border-crimson/40">
                {badge}
              </span>
            )}
          </div>
          <p className="text-xs leading-relaxed text-muted mt-1.5">{description}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:justify-end flex-1 overflow-x-auto custom-scrollbar">
        {cards.map(c => (
          <CardView key={c.id} card={c} small={false} />
        ))}
      </div>
    </div>
  );
}

export default function RulesModal({ open, onClose }: RulesModalProps) {
  if (!open) return null;

  const rankings: RankingItemProps[] = [
    {
      rankNumber: 1,
      title: 'Super Six',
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
      <div className="absolute inset-0 bg-void/90 backdrop-blur-md" />

      <div
        className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl overflow-hidden panel-glow panel"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-5 sm:p-6 border-b flex items-start justify-between shrink-0 panel">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-cyan tracking-wider">S6</span>
              <span className="text-xs text-muted">
                Official Rulebook &amp; Specification
              </span>
            </div>
            <h2 className="font-extrabold text-2xl sm:text-3xl text-white tracking-tight mt-1">
              SUPER 6 HAND RANKINGS &amp; RULES
            </h2>
            <p className="text-xs sm:text-sm mt-1 text-muted">
              The real-time multiplayer shedding card game for 2–6 players.
            </p>
          </div>

          <button
            onClick={onClose}
            className="btn btn-ghost p-2 rounded-xl"
            title="Close"
          >
            <span className="font-bold">×</span>
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-8 custom-scrollbar flex-1">
          <div className="panel border border-glass-muted p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-white">
                Card Rank Order (Lowest → Highest)
              </p>
              <p className="text-xs text-muted">
                3 is the lowest card in the deck. 2 is the highest card (above Ace).
              </p>
            </div>
            <div className="flex flex-wrap gap-1 items-center">
              {RANKS.map((r, i) => (
                <span
                  key={r}
                  className={`inline-flex items-center justify-center font-bold text-xs px-2 py-1 rounded border ${
                    r === '2'
                      ? 'bg-cyan/10 text-cyan border-cyan/50'
                      : 'bg-glass text-muted border-glass-muted'
                  }`}
                >
                  {r}
                  {i < RANKS.length - 1 && <span className="text-muted text-[10px] ml-1">›</span>}
                </span>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-muted">&#10079;</span>
              <h3 className="text-sm font-medium text-white">
                Hand Rankings (High to Low)
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {rankings.map(item => (
                <RankingItem key={item.rankNumber} {...item} />
              ))}
            </div>
          </div>

          <div className="space-y-4 pt-2 border-t border-glass-muted">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-muted">⧗</span>
              <h3 className="text-sm font-medium text-white">
                Comprehensive Rules &amp; Game Mechanics
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="panel border border-glass-muted p-4 space-y-2 text-xs">
                <h4 className="font-medium text-sm text-white">Objective &amp; Setup</h4>
                <ul className="space-y-1.5 text-muted">
                  <li>• Players: 2 to 6 players (human or bots).</li>
                  <li>• Decks: 2 to 4 standard 52-card decks combined. No jokers.</li>
                  <li>• Deal: Cards are dealt equally to all players at the start of each round. Any leftover cards are set aside face-down.</li>
                  <li>• Goal: Shed all cards from your hand. The last player holding cards is the Loser.</li>
                </ul>
              </div>

              <div className="panel border border-glass-muted p-4 space-y-2 text-xs">
                <h4 className="font-medium text-sm text-white">Beating the Table</h4>
                <ul className="space-y-1.5 text-muted">
                  <li>• Leading: The round leader may play any legal Set or Super Six.</li>
                  <li>• Matching Count: To beat a Set, you must play a Set with the exact same number of cards and a strictly higher rank (e.g. 3 Jacks beat 3 Tens).</li>
                  <li>• Trump Power: Any Super Six can beat ANY Set (singles, pairs, triples, quads, or 5/6 of a kind).</li>
                  <li>• Beating Super Six: A Super Six on the table can only be beaten by a higher-strength Super Six.</li>
                </ul>
              </div>

              <div className="panel border border-glass-muted p-4 space-y-2 text-xs">
                <h4 className="font-medium text-sm text-white">Super Six Sequence Strengths</h4>
                <p className="text-muted">
                  A Super Six consists of 3 consecutive ranks with 2 cards each. Ranked from lowest to highest:
                </p>
                <div className="p-2.5 rounded-lg bg-void border border-glass-muted font-mono text-[11px] text-white space-y-0.5">
                  <p>3-4-5 &lt; 4-5-6 &lt; 5-6-7 &lt; 6-7-8 &lt; 7-8-9 &lt; 8-9-10 &lt; 9-10-J &lt; 10-J-Q &lt; J-Q-K &lt; Q-K-A &lt; 2-3-4 &lt; A-2-3 (Highest)</p>
                </div>
                <p className="text-[11px] text-muted">
                  * Note: K-A-2 is NOT a valid wrap-around. Only 2-3-4 and A-2-3 wrap.
                </p>
              </div>

              <div className="panel border border-glass-muted p-4 space-y-2 text-xs">
                <h4 className="font-medium text-sm text-white">Turn Flow &amp; Next Game</h4>
                <ul className="space-y-1.5 text-muted">
                  <li>• Play proceeds clockwise. On your turn, play a beating card combination or Skip.</li>
                  <li>• If you have no valid plays that can beat the table, the game will automatically skip your turn.</li>
                  <li>• When all other players skip in succession, the table clears. The player who made the last play wins the round and leads the next round.</li>
                  <li>• When a game finishes, the loser deals next, and the player clockwise from the loser leads the first round.</li>
                </ul>
              </div>
            </div>

            <div className="panel border border-glass-muted p-4 flex items-start gap-3 text-xs">
              <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 bg-glass text-cyan border border-glass-muted">
                i
              </span>
              <div>
                <h5 className="text-sm font-medium text-white">In-Game Controls &amp; Features</h5>
                <p className="text-muted leading-relaxed">
                  • Single Card Throw: In single card rounds, drag a card directly onto the green felt table to throw it instantly.<br />
                  • Hand Sorting: Click and drag cards horizontally to reorder your hand as you like, or tap the ↕ Sort button to group by rank.<br />
                  • Multiple Selection: Click cards to select pairs, triples, or a Super Six, then tap the Play button.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 border-t flex items-center justify-between shrink-0 panel">
          <span className="text-xs text-muted hidden sm:inline">
            Super 6 Official Rules &amp; Hand Hierarchy
          </span>
          <button
            onClick={onClose}
            className="btn btn-primary px-6 py-2.5 rounded-xl font-bold text-sm ml-auto"
          >
            Close Rulebook
          </button>
        </div>
      </div>
    </div>
  );
}