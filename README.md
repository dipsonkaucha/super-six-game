# Super 6

A fast-paced real-time card shedding game for 2–6 players — humans, bots, or a mix.

The goal is simple: **get rid of all your cards. The last player holding cards loses.**

## How to play

1. Enter a display name and **create a room** — you'll get a room code to share with friends.
2. Fill the table with the **+ Easy / Medium / Hard Bot** buttons, or invite friends to join with the code.
3. Adjust the deck count and turn timer if you like, then **Start Game** (at least 2 players needed).
4. On your turn, tap the cards you want to play and hit **Play** — or **Skip**.

## The rules

### What can you play?

- **A Set** — one or more cards of the same rank (a single card, a pair, a triple, a quad…)
- **A Super Six** — exactly six cards: three consecutive ranks, two of each
  - Examples: 3-3 4-4 5-5, or 2-2 3-3 4-4

### Rank order (low → high)

3 < 4 < 5 < 6 < 7 < 8 < 9 < 10 < J < Q < K < A < **2**

(The 2 is the highest card. Suits don't matter.)

### Beating what's on the table

| On the table | You can beat it with |
|---|---|
| Nothing (you lead) | Any valid play |
| A Set | A strictly higher-rank Set with the same number of cards, or any Super Six |
| A Super Six | Only a stronger Super Six |

**Super Six strength:** 3-4-5 < 4-5-6 < … < Q-K-A < 2-3-4 < **A-2-3** (highest). Note that K-A-2 is *not* a valid Super Six.

### Turns and rounds

- Play goes clockwise. You can play or skip.
- A round ends when everyone else has skipped since the last play — the last player to play leads the next round.
- Players who empty their hand are out (in finish order). The game ends when one player remains: that player loses and deals the next game.

## Run it locally

Prerequisites: **Node.js ≥ 18** and **pnpm** (`npm install -g pnpm` if you don't have it).

```bash
pnpm install   # first time only
pnpm dev       # starts server + client
```

Then open **http://localhost:5173** in your browser. The game server runs on port 3000 and the web client on 5173 (Vite proxies the WebSocket traffic automatically).

## Handy commands

```bash
pnpm test     # run the game-engine test suite
pnpm build    # production build of all packages
```
