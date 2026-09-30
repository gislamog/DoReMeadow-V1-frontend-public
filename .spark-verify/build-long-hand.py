"""Meet C hand: same placement/scale as the old strip, but extended down the
palm and forearm so the viewport (not the bitmap) decides where it's cut.

Mapping is derived from the old 720x248 asset's tips so the fingertips land
exactly where they did before.

Writes piano-hand.png (plain) plus one image per finger with that finger's
outline in orange (piano-hand-thumb.png ... piano-hand-pinky.png), all with
the same crop and inside fill so they swap without shifting.
"""
from PIL import Image, ImageDraw
from pathlib import Path
import numpy as np

# Semi-transparent grey inside the outline (RGBA). Set alpha to 0 for none.
FILL = (140, 140, 140, 90)

INSPO = Path(r"Piano Game Inspo")
OUT = Path(r"piano-pogo-game\public\assets")
LAYERS = [
    ("piano-hand.png", "3_Right_Hand_Thin.png"),
    ("piano-hand-thumb.png", "3_Right_Hand_Thin_Thumb.png"),
    ("piano-hand-index.png", "3_Right_Hand_Thin_Index.png"),
    ("piano-hand-middle.png", "3_Right_Hand_Thin_Middle.png"),
    ("piano-hand-ring.png", "3_Right_Hand_Thin_Ring.png"),
    ("piano-hand-pinky.png", "3_Right_Hand_Thin_Pinky.png"),
]


def inside_mask(img):
    """Pixels the border can't reach: the hand's inside plus its outline.
    Works because the source outline is a closed shape."""
    wall = np.array(img)[:, :, 3] > 20
    outside = np.zeros_like(wall)
    outside[0, :] = ~wall[0, :]
    outside[-1, :] = ~wall[-1, :]
    outside[:, 0] = ~wall[:, 0]
    outside[:, -1] = ~wall[:, -1]
    open_ = ~wall
    while True:
        grown = outside.copy()
        grown[1:, :] |= outside[:-1, :]
        grown[:-1, :] |= outside[1:, :]
        grown[:, 1:] |= outside[:, :-1]
        grown[:, :-1] |= outside[:, 1:]
        grown &= open_
        if (grown == outside).all():
            return ~outside
        outside = grown


def reachable_from_border(wall):
    open_ = ~wall
    outside = np.zeros_like(wall)
    outside[0, :] = open_[0, :]
    outside[-1, :] = open_[-1, :]
    outside[:, 0] = open_[:, 0]
    outside[:, -1] = open_[:, -1]
    while True:
        grown = outside.copy()
        grown[1:, :] |= outside[:-1, :]
        grown[:-1, :] |= outside[1:, :]
        grown[:, 1:] |= outside[:, :-1]
        grown[:, :-1] |= outside[:, 1:]
        grown &= open_
        if (grown == outside).all():
            return outside
        outside = grown


def dilate(mask, steps):
    out = mask.copy()
    for _ in range(steps):
        grown = out.copy()
        grown[1:, :] |= out[:-1, :]
        grown[:-1, :] |= out[1:, :]
        grown[:, 1:] |= out[:, :-1]
        grown[:, :-1] |= out[:, 1:]
        out = grown
    return out


def finger_region(img):
    """The orange finger: its orange outline (an upside-down U), closed with a
    straight line across the finger's base, plus everything inside it."""
    a = np.array(img).astype(int)
    r, g, b, al = a[:, :, 0], a[:, :, 1], a[:, :, 2], a[:, :, 3]
    orange = (al > 60) & (r > 150) & (r - b > 80) & (g > 60) & (g < 210)
    ys, xs = np.nonzero(orange)
    tip_x = xs[np.argmin(ys)]
    left, right = xs < tip_x, xs > tip_x
    i_left = np.argmax(np.where(left, ys, -1))
    i_right = np.argmax(np.where(right, ys, -1))
    chord = Image.new("L", (img.width, img.height), 0)
    ImageDraw.Draw(chord).line(
        [(int(xs[i_left]), int(ys[i_left])), (int(xs[i_right]), int(ys[i_right]))], fill=255, width=3
    )
    wall = orange | (np.array(chord) > 0)
    region = dilate(~reachable_from_border(wall), 2)
    # Cut exactly on the base line: the finger keeps only what's above it, the
    # hand keeps everything below. The page clips the moving finger outline on
    # the same line.
    x1, y1, x2, y2 = float(xs[i_left]), float(ys[i_left]), float(xs[i_right]), float(ys[i_right])
    yy, xx = np.mgrid[0:img.height, 0:img.width]
    # Vertical distance below the base line (negative = above it).
    below_line = yy - (y1 + (xx - x1) * (y2 - y1) / (x2 - x1))
    return region & (below_line < 0), below_line, (x1, y1, x2, y2)


def keep(img_or_array, where):
    a = np.array(img_or_array).copy()
    a[~where, 3] = 0
    return Image.fromarray(a)


def solid_fill(where, rgb):
    a = np.zeros(where.shape + (4,), dtype=np.uint8)
    a[where] = rgb + (255,)
    return Image.fromarray(a)


def with_fill(img, mask, rgba):
    fill = np.zeros((img.height, img.width, 4), dtype=np.uint8)
    fill[mask] = rgba
    return Image.alpha_composite(Image.fromarray(fill), img)


# Source tips (OrangeTip centroids) and where the old asset put them.
src_tips = [(358.0, 460.7), (746.4, 64.7), (1138.8, 144.6), (1565.4, 335.2), (1938.7, 521.7)]
old_thumb, old_pinky = (106.8, 164.4), (624.8, 184.4)

s = (old_pinky[0] - old_thumb[0]) / (src_tips[-1][0] - src_tips[0][0])
off_x = old_thumb[0] - src_tips[0][0] * s
off_y = old_thumb[1] - src_tips[0][1] * s

# Source-space window: old window, widened left so the palm outline isn't
# clipped, and extended down past the wrist.
sx0 = min(-off_x / s, -12.0)
sx1 = (720 - off_x) / s
sy0 = -off_y / s
sy1 = 4500.0  # stop above the forearm's end cap

W = int(round((sx1 - sx0) * s))
H = int(round((sy1 - sy0) * s))

mask = None
for out_name, src_name in LAYERS:
    src = Image.open(INSPO / src_name).convert("RGBA")
    scaled = src.resize((int(round(src.width * s)), int(round(src.height * s))), Image.Resampling.LANCZOS)
    if mask is None:
        # From the plain outline, before cropping, while the forearm cap
        # still closes the shape. Reused for every finger layer.
        mask = inside_mask(scaled)
    pieces = [(out_name, with_fill(scaled, mask, FILL) if FILL[3] else scaled)]
    if src_name != "3_Right_Hand_Thin.png":
        # Four layers per finger so only the finger moves:
        #   piano-hand-index.png              hand outline, minus the finger
        #   piano-hand-index-finger.png       finger outline
        #   piano-hand-index-fill.png         hand fill, minus the finger (SOLID)
        #   piano-hand-index-finger-fill.png  finger fill (SOLID)
        # The page draws both fills solid inside one group and makes the group
        # see-through once (opacity = FILL alpha), so the overlapping pieces
        # never stack darker or leave a seam, even while the finger moves.
        region, below_line, (x1, y1, x2, y2) = finger_region(scaled)
        hand_fill_area = mask & (~region | (below_line > -3))  # reach 3px past the cut
        pieces = [
            (out_name, keep(scaled, ~region)),
            (out_name.replace(".png", "-finger.png"), keep(scaled, region)),
            (out_name.replace(".png", "-fill.png"), solid_fill(hand_fill_area, FILL[:3])),
            (out_name.replace(".png", "-finger-fill.png"), solid_fill(mask & region, FILL[:3])),
        ]
        ox, oy = round(-sx0 * s), round(-sy0 * s)
        # Base line in output-image px, extended to both image edges -> the
        # page's clip line (see FINGER_BASE in piano-hand.js).
        slope = (y2 - y1) / (x2 - x1)
        y_left = (y1 + oy) + (0 - (x1 + ox)) * slope
        y_right = (y1 + oy) + (W - (x1 + ox)) * slope
        print("BASE", out_name, round(y_left, 1), round(y_right, 1))
    for name, piece in pieces:
        canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        canvas.paste(piece, (int(round(-sx0 * s)), int(round(-sy0 * s))), piece)
        canvas.save(OUT / name)
        print("saved", name)

tips = [(round((x - sx0) * s, 1), round((y - sy0) * s, 1)) for x, y in src_tips]
print("SIZE", W, H)
print("TIPS", tips)
