#!/usr/bin/env python3
"""Generate a clean standard 52-card deck as PNGs for Super 6.

Layout on disk (matches CardView.tsx):
    public/assets/cards/{hearts,diamonds,clubs,spades}/{A,2..10,J,Q,K}.png

Court cards (J/Q/K) are drawn as a framed suit -- not hand-drawn portraits.
Ace uses one large centered pip. Number cards use the classic two-column pip
arrangement. Pips and corner symbols are drawn as geometric shapes (rhombus
diamonds, lobe-and-point hearts, shouldered spades, three-lobed clubs), not
font glyphs, so they read as real playing cards. Everything is rendered at
3x and downscaled with Lanczos for crisp edges.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "public" / "assets" / "cards"

# --- geometry (card pixel size, logical) ---
W, H = 300, 420
RANK_SIZE = 64        # big reference for corner rank scaling
CORNERS = 22          # offset of corner index from the edge
SCALE = 3             # supersample factor

RED = (214, 40, 40, 255)
BLACK = (33, 33, 40, 255)

PIPS = 48            # number-card pip size (logical)
CORNER_SUIT = 30     # corner index suit size (logical)
CORNER_RANK = 46     # corner index rank font (logical)


def font(sz):
    for f in ["Arial Bold.ttf", "Arial Unicode.ttf", "Arial.ttf"]:
        try:
            return ImageFont.truetype(f"/System/Library/Fonts/Supplemental/{f}", sz)
        except OSError:
            pass
    return ImageFont.load_default()


def sf(px):
    return font(px * SCALE)


# --- geometric suit shapes (drawn in pixel space) ---
def _diamond(d, cx, cy, px, color):
    hw = px * 0.40
    hv = px * 0.52
    d.polygon([(cx, cy - hv), (cx + hw, cy), (cx, cy + hv), (cx - hw, cy)], fill=color)


def _heart(d, cx, cy, px, color):
    w, h = px * 0.92, px * 1.0
    top = cy - h / 2
    r = w / 4
    lc, rc = cx - w / 4, cx + w / 4
    d.ellipse([lc - r, top, lc + r, top + 2 * r], fill=color)
    d.ellipse([rc - r, top, rc + r, top + 2 * r], fill=color)
    xL, xR = lc - r, rc + r
    d.polygon([(xL, top + r * 1.1), (xR, top + r * 1.1), (cx, cy + h / 2)], fill=color)


def _spade(d, cx, cy, px, color):
    hw = 0.40 * px          # half width at the shoulders
    r = 0.16 * px          # shoulder lobe radius
    top_y = cy - 0.50 * px
    sh_y = cy - 0.04 * px   # shoulder center height
    bot_y = cy + 0.40 * px
    bridge = sh_y + r * 0.3
    # pointed top down to the shoulders
    d.polygon([(cx, top_y), (cx - hw, bridge), (cx + hw, bridge)], fill=color)
    # two rounded shoulders
    d.ellipse([cx - hw, sh_y - r, cx - hw + 2 * r, sh_y + r], fill=color)
    d.ellipse([cx + hw - 2 * r, sh_y - r, cx + hw, sh_y + r], fill=color)
    # pointed bottom
    d.polygon([(cx - hw, bridge), (cx + hw, bridge), (cx, bot_y)], fill=color)
    # stem
    sw = 0.08 * px
    d.polygon([(cx - sw, bot_y - r * 0.6), (cx + sw, bot_y - r * 0.6),
               (cx + sw * 1.8, cy + 0.52 * px), (cx - sw * 1.8, cy + 0.52 * px)], fill=color)


def _club(d, cx, cy, px, color):
    r = px * 0.34
    d.ellipse([cx - r, cy - 0.30 * px - r, cx + r, cy - 0.30 * px + r], fill=color)
    lo = cy + 0.18 * px
    lx, rx = cx - 0.30 * px, cx + 0.30 * px
    d.ellipse([lx - r, lo - r, lx + r, lo + r], fill=color)
    d.ellipse([rx - r, lo - r, rx + r, lo + r], fill=color)
    sw = px * 0.10
    st = cy + 0.30 * px
    d.polygon([(cx - sw, st), (cx + sw, st),
               (cx + sw * 2.2, cy + 0.52 * px), (cx - sw * 2.2, cy + 0.52 * px)], fill=color)


SHAPES = {"hearts": _heart, "diamonds": _diamond, "spades": _spade, "clubs": _club}


def paste_suit(canvas, suit, cx, cy, px, color, flip=False):
    """Alpha-composite a suit shape centered at logical (cx, cy), logical height px."""
    S = SCALE
    m = int(px * 0.22) + 6
    box = int(px * S) + 2 * m * S
    tile = Image.new("RGBA", (box, box), (0, 0, 0, 0))
    SHAPES[suit](ImageDraw.Draw(tile), box / 2, box / 2, px * S, color)
    if flip:
        tile = tile.rotate(180)
    canvas.alpha_composite(tile, (int(cx * S - box / 2), int(cy * S - box / 2)))


# --- card pieces ---
def rounded_card(d):
    S = SCALE
    r = 26 * S
    d.rounded_rectangle([0, 0, W * S - 1, H * S - 1], radius=r, fill=(255, 255, 255, 255))
    d.rounded_rectangle([0, 0, W * S - 1, H * S - 1], radius=r, outline=(210, 214, 220, 255), width=2 * S)


# Classic two-column pip layouts. Coordinates are (fx, fy, flipped) with L/R at
# 0.34/0.66 and center column at 0.5. The 10 gets 4-per-column + 2 center.
def rank_pips(n):
    L, R, C = 0.34, 0.66, 0.5
    layouts = {
        2: [(C, .28, False), (C, .72, True)],
        3: [(C, .27, False), (C, .5, False), (C, .73, True)],
        4: [(L, .28, False), (R, .28, False), (L, .72, True), (R, .72, True)],
        5: [(L, .27, False), (R, .27, False), (C, .5, False), (L, .73, True), (R, .73, True)],
        6: [(L, .27, False), (R, .27, False), (L, .5, False), (R, .5, False), (L, .73, True), (R, .73, True)],
        7: [(L, .26, False), (R, .26, False), (C, .39, False), (L, .52, False), (R, .52, False), (L, .74, True), (R, .74, True)],
        8: [(L, .24, False), (R, .24, False), (C, .38, False), (C, .62, True), (L, .5, False), (R, .5, False), (L, .76, True), (R, .76, True)],
        9: [(L, .24, False), (R, .24, False), (L, .40, False), (R, .40, False), (C, .5, False), (L, .60, True), (R, .60, True), (L, .76, True), (R, .76, True)],
        10: [(L, .22, False), (R, .22, False), (L, .39, False), (R, .39, False),
              (L, .61, True), (R, .61, True), (L, .78, True), (R, .78, True),
              (C, .30, False), (C, .70, True)],
    }
    return [(fx * W, fy * H, flip) for fx, fy, flip in layouts[n]]


def corner_block(rank, suit, color):
    """A small tile holding the corner rank index + suit, for the top-left.
    The bottom-right corner reuses this tile rotated 180 degrees."""
    S = SCALE
    bw, bh = 64, 100
    tile = Image.new("RGBA", (bw * S, bh * S), (0, 0, 0, 0))
    td = ImageDraw.Draw(tile)
    td.text((12 * S, 8 * S), rank, font=sf(CORNER_RANK), fill=color, anchor="la")
    paste_suit(tile, suit, 30, 82, CORNER_SUIT, color, flip=False)
    return tile


def corners(canvas, rank, suit, color):
    block = corner_block(rank, suit, color)
    S = SCALE
    bw, bh = block.width, block.height
    canvas.alpha_composite(block, (CORNERS * S, CORNERS * S))
    canvas.alpha_composite(block.rotate(180),
                           (W * S - CORNERS * S - bw, H * S - CORNERS * S - bh))


def face(canvas, d, rank, suit, color):
    S = SCALE
    d.rounded_rectangle([70 * S, 66 * S, (W - 70) * S, (H - 66) * S],
                        radius=18 * S, outline=color, width=4 * S)
    paste_suit(canvas, suit, W / 2, H / 2, 150, color, flip=False)


def make_card(rank, suit):
    S = SCALE
    img = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    rounded_card(d)
    color = RED if suit in ("hearts", "diamonds") else BLACK
    if rank == "A":
        paste_suit(img, suit, W / 2, H / 2, 200, color, flip=False)
    elif rank in ("J", "Q", "K"):
        face(img, d, rank, suit, color)
    else:
        for x, y, flip in rank_pips(int(rank)):
            paste_suit(img, suit, x, y, PIPS, color, flip)
    corners(img, rank, suit, color)
    return img.resize((W, H), Image.LANCZOS)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    written = []
    for suit in ["hearts", "diamonds", "clubs", "spades"]:
        (OUT / suit).mkdir(exist_ok=True)
        for rank in ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"]:
            p = OUT / suit / f"{rank}.png"
            make_card(rank, suit).save(p)
            written.append(str(p.relative_to(OUT)))
    print(f"Wrote {len(written)} card PNGs to {OUT}")


if __name__ == "__main__":
    main()
