#!/usr/bin/env python3
"""Generate a clean standard 52-card deck as PNGs for Super 6.

Layout on disk (matches CardView.tsx):
    public/assets/cards/{hearts,diamonds,clubs,spades}/{A,2..10,J,Q,K}.png

Court cards (J/Q/K) are drawn as a framed pip with the letter monogram --
not hand-drawn portraits. Ace uses one large centered pip. Number cards
use the classic two-column pip arrangement.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "public" / "assets" / "cards"

# --- geometry (card pixel size) ---
W, H = 300, 420
SUIT_SIZE = 78          # big corner / centered symbol
RANK_SIZE = 64          # corner rank
CORNERS = 22           # offset of corner rank/suit from the edge

RED = (214, 40, 40, 255)
BLACK = (33, 33, 40, 255)

SUIT_CHAR = {"hearts": "♥", "diamonds": "♦", "clubs": "♣", "spades": "♠"}

def font(sz):
    for f in ["Arial Bold.ttf", "Arial Unicode.ttf", "Arial.ttf"]:
        try:
            return ImageFont.truetype(f"/System/Library/Fonts/Supplemental/{f}", sz)
        except OSError:
            pass
    return ImageFont.load_default()

def text_size(draw, text, f):
    bb = draw.textbbox((0, 0), text, font=f)
    return bb[2] - bb[0], bb[3] - bb[1]

def rounded_card(draw):
    r = 26
    draw.rounded_rectangle([0, 0, W - 1, H - 1], radius=r, fill=(255, 255, 255, 255))
    draw.rounded_rectangle([0, 0, W - 1, H - 1], radius=r, outline=(210, 214, 220, 255), width=2)

# Explicit, reliable per-rank layouts (x as fraction of W, y as fraction of H, flipped bool)
# Two columns at 0.34 / 0.66. Center column for 2,3,7.
def rank_pips(n, suit):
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
        10: [(L, .22, False), (R, .22, False), (L, .39, False), (R, .39, False), (C, .5, False), (L, .61, True), (R, .61, True), (L, .78, True), (R, .78, True)],
    }
    out = []
    for fx, fy, flip in layouts[n]:
        out.append((fx * W, fy * H, flip))
    return out

def draw_suit(draw, x, y, suit, color, frac=1.0, flip=False):
    ch = SUIT_CHAR[suit]
    f = font(int(SUIT_SIZE * frac))
    # flipped pips keep upright orientation; subtle at card size, not worth a rotate
    draw.text((x, y), ch, font=f, fill=color, anchor="mm")

def corners(draw, rank, suit, color):
    ch = SUIT_CHAR[suit]
    fr = font(RANK_SIZE)
    fs = font(int(SUIT_SIZE * 0.62))
    # top-left
    draw.text((CORNERS, CORNERS - 6), rank, font=fr, fill=color, anchor="lm")
    tw, th = text_size(draw, ch, fs)
    draw.text((CORNERS + 4, CORNERS + RANK_SIZE + 4), ch, font=fs, fill=color, anchor="lm")
    # bottom-right (rotated look): mirror
    draw.text((W - CORNERS, H - CORNERS + 6), rank, font=fr, fill=color, anchor="rm")
    draw.text((W - CORNERS - 4, H - CORNERS - RANK_SIZE - 4), ch, font=fs, fill=color, anchor="rm")

def draw_face(draw, rank, suit, color):
    ch = SUIT_CHAR[suit]
    # outer frame (inset to clear the corner index)
    draw.rounded_rectangle([70, 66, W - 70, H - 66], radius=18, outline=color, width=4)
    # big suit pip centered
    fs = font(150)
    tw, th = text_size(draw, ch, fs)
    draw.text((W / 2 - tw / 2, H / 2 - th / 2 - 10), ch, font=fs, fill=color, anchor="mm")
    # monogram letters under the pip
    fl = font(72)
    draw.text((W / 2, H / 2 + 96), rank, font=fl, fill=color, anchor="mm")

def make_card(rank, suit):
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    rounded_card(d)
    color = RED if suit in ("hearts", "diamonds") else BLACK
    if rank == "A":
        d.text((0, 0), "", font=font(1), fill=color)
        big = font(230)
        ch = SUIT_CHAR[suit]
        tw, th = text_size(d, ch, big)
        d.text((W / 2 - tw / 2, H / 2 - th / 2 - 6), ch, font=big, fill=color, anchor="mm")
        corners(d, rank, suit, color)
    elif rank in ("J", "Q", "K"):
        draw_face(d, rank, suit, color)
        corners(d, rank, suit, color)
    else:
        n = int(rank)
        for x, y, flip in rank_pips(n, suit):
            draw_suit(d, x, y, suit, color, frac=0.5, flip=flip)
        corners(d, rank, suit, color)
    return img

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    written = []
    for suit in ["hearts", "diamonds", "clubs", "spades"]:
        (OUT / suit).mkdir(exist_ok=True)
        for rank in ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"]:
            img = make_card(rank, suit)
            # flatten onto transparent bg, save as RGB png with white? Keep transparent corners.
            p = OUT / suit / f"{rank}.png"
            img.save(p)
            written.append(str(p.relative_to(OUT)))
    print(f"Wrote {len(written)} card PNGs to {OUT}")

if __name__ == "__main__":
    main()
