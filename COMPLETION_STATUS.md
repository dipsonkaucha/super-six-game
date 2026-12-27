# Valid Card Highlighting Feature - COMPLETED

## Summary
The visual feedback feature showing which cards are valid plays has been fully implemented in `packages/client/src/components/Game.tsx`.

## What was implemented
1. **Import** (line 4): `findValidPlays` from `@super6/engine`
2. **useEffect** (lines 498-513): Tracks `validCardIds` Set when it's the player's turn, computing all valid plays using `findValidPlays(serverHand, gameState.lastPlay)`
3. **Card highlighting** (line 876-884): Cards that are part of valid plays get `ring-3 ring-primary ring-offset-void opacity-100` Tailwind classes when `dealStage === 'revealed'` and the card ID is in `validCardIds`

## How it works
- When it's the player's turn and cards are face-up (`dealStage === 'revealed'`), cards that can form valid Sets or Super Six hands are highlighted with a primary-colored ring
- The `validCardIds` Set is recomputed on every turn change using the engine's `findValidPlays()` function
- Invalid selections still show the error message as before
- TypeScript compilation passes cleanly with `npx tsc --noEmit`

## Status
- ✅ Feature implemented and type-checked
- ✅ Build compiles successfully
- ✅ No further changes needed