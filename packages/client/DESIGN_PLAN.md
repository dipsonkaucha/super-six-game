# Premium Design System Plan for Super 6

## Color Token System (hex values)
- **void**: `#0b0c1d` – deep navy background (non‑black dark)
- **ink**: `#14162b` – slightly lighter panel surface
- **glass**: `#20223d` – subtle overlay for hover states
- **cyan**: `#00e5ff` – suit accent for clubs and spades
- **crimson**: `#ff3c78` – suit accent for hearts
- **gold**: `#ffb400` – suit accent for diamonds
- **mint**: `#00ffa3` – highlight and interactive glow
- **glow‑cyan**: `rgba(0,229,255,0.45)`
- **glow‑crimson**: `rgba(255,60,120,0.45)`
- **glow‑gold**: `rgba(255,180,0,0.45)`

## Typography
- **Display**: "Playfair Display" – high‑stakes serif for headings & key UI labels.
- **Body / UI**: "Plus Jakarta Sans" (already loaded) – clean sans for body text.
- **Mono**: "JetBrains Mono" – for code snippets & debug panels.
- **Scale**: 1.25× modular‑scale, base 14 px (body), 20 px (h1), 28 px (h2).
- **Weights**: 400 (regular), 600 (semibold), 800 (extrabold) for emphasis.

## Layout Concept (ASCII wire‑frame)
```
+---------------------------------------------------+
|                SUPER 6 (logo)                    |
+---------------------------------------------------+
|               ┌───────────────┐                 |
|   Player 1 →  │   Game Board   │ ← Player 2   |
|               └───────────────┘                 |
+---------------------------------------------------+
|   Footer – status, chat, round info (centered)    |
+---------------------------------------------------+
```
- Content is centered with a max‑width of 960 px.
- Panels use `border‑radius: 12px` and subtle neon `box‑shadow`.
- Player pods have a glowing accent ring matching their suit.

## Design Principles
1. **Premium Neon‑Mood** – dark backdrop with vivid suit‑derived glows.
2. **Suit‑Informed Identity** – each player’s UI colors match their suit.
3. **Clarity Over Flash** – glows are subtle, never obscure text.
4. **Consistent Typography** – serif for hierarchy, sans for readability.
5. **Responsive Discipline** – layout scales smoothly to mobile, preserving aspect ratios.
