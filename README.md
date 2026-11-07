# Super 6 — Real-time Multiplayer Card Game

A shedding card game for 2–6 players (humans and/or bots) using multiple standard 52-card decks.

## How to Run

### Prerequisites
- **Node.js** ≥ 18 (tested with v22)
- **pnpm** (install with `npm install -g pnpm` if needed)

### Steps

```bash
# 1. Open a terminal and navigate to the project
cd "C:\Users\shanks\Desktop\super 6"

# 2. Install dependencies (first time only)
pnpm install

# 3. Start the game (both server + client)
pnpm dev
```

**Then open your browser to: http://localhost:5173**

The game server runs on port 3000 and the web client on port 5173 (Vite proxies WebSocket traffic automatically).

### Playing
1. Enter a display name and click **Create Room**
2. Add bots using the **+ Easy/Medium/Hard Bot** buttons, or share the room code with friends
3. Adjust deck count and turn timer if desired
4. Click **Start Game** when ready (need at least 2 players)
5. Tap cards in your hand to select them, then click **Play** or **Skip**

### Other Commands

```bash
pnpm test           # Run engine test suite (39 tests)
pnpm build          # Production build of all packages
```

## Project structure (monorepo)

```
packages/
  shared/   — types, constants, message schemas (zod)
  engine/   — pure rules engine, bots, zero DOM/Node deps
  server/   — Node + Socket.IO authoritative server
  client/   — React + Vite + Tailwind mobile-first UI
```

## Rules summary

### Goal
Get rid of all your cards. The last player holding cards is the **loser**.

### Card rank order (low → high)
3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A, **2**

### Valid plays
| Play | Description |
|------|-------------|
| **Set** | 1+ cards of the same rank (single, pair, triple, quad, …) |
| **Super Six** | Exactly 6 cards = 3 consecutive ranks × 2 cards each |

### Beating
- **Empty table (leading)**: any valid play.
- **Set on table**: same-count, strictly higher rank Set, OR any Super Six.
- **Super Six on table**: only a higher-strength Super Six.

### Super Six strength (low → high)
3-4-5 < 4-5-6 < … < Q-K-A < **2-3-4** < **A-2-3** (highest)  
K-A-2 is **not** valid.

### Turn flow
- Clockwise by seat. Players may play or skip (pass).
- No valid play → auto-skipped.
- Round ends when all other active players have skipped since the last play.
- The player who made the last play leads the next round.
- Players who empty their hand are "out" (finish order recorded).
- Game ends when 1 player remains (the loser).

### Next game
- Loser deals. Player clockwise from loser leads first.

## Protocol overview

Client → Server: `create_room`, `join_room`, `play`, `skip`, `start_game`, …  
Server → Client: `room_state`, `game_state` (personalized), `event`, `error`

## Assumptions

- **No jokers** in any deck.
- **Suits are cosmetic** — irrelevant to gameplay mechanics.
- A set of 6 same-rank cards is a **Set**, not a Super Six.
- The first game's leader is chosen at random.
- Bot delay (700–1400 ms) is applied at the server level.
- `LEADER_AFTER_LOSER_CLOCKWISE` is a config constant (currently `true`).
- The engine uses `structuredClone` for immutable state (requires Node ≥ 17).
- Turn timer logic lives in the server, not the engine.

## Roadmap

- [x] Phase 1 — Engine + tests (39 passing)
- [x] Phase 2 — Server (rooms, lobby, WebSocket, reconnection, bots)
- [x] Phase 3 — Client (React + Vite + Tailwind, mobile-first, playable)
- [ ] Phase 4 — Polish (animations, sounds, themes, PWA, Dockerfile)
- [ ] Phase 5 — Android (Capacitor wrapper, on request)
