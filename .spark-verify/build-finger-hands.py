"""Crop per-finger hand layers to the shared tip layout canvas."""
from PIL import Image
import numpy as np
from pathlib import Path

inspo = Path(r"Piano Game Inspo")
out_dir = Path(r"piano-pogo-game\public\assets")

otip = Image.open(inspo / "3_Right_Hand_Thin_OrangeTip.png").convert("RGBA")
oa = np.array(otip)
r, g, b, a = oa[:, :, 0], oa[:, :, 1], oa[:, :, 2], oa[:, :, 3]
is_o = (r > 180) & (g > 70) & (g < 180) & (b < 80) & (a > 80)
H, W = is_o.shape
visited = np.zeros_like(is_o, dtype=bool)
clusters = []
ys, xs = np.where(is_o)
for y, x in zip(ys, xs):
    if visited[y, x]:
        continue
    stack = [(y, x)]
    visited[y, x] = True
    pts = []
    while stack:
        cy, cx = stack.pop()
        pts.append((cx, cy))
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < H and 0 <= nx < W and is_o[ny, nx] and not visited[ny, nx]:
                visited[ny, nx] = True
                stack.append((ny, nx))
    if len(pts) >= 40:
        clusters.append(pts)
clusters.sort(key=lambda p: sum(x for x, _ in p) / len(p))
assert len(clusters) == 5
tips = [
    (sum(x for x, _ in p) / len(p), sum(y for _, y in p) / len(p))
    for p in clusters
]

# Same safe crop as current hand layout (avoid source edge-clipped palm)
thin_ref = Image.open(inspo / "3_Right_Hand_Thin.png").convert("RGBA")
thin_a = np.array(thin_ref)[:, :, 3]
tip_span = tips[-1][0] - tips[0][0]
cy0 = max(0, int(min(y for _, y in tips) - tip_span * 0.06))
cy1 = 688
band = thin_a[cy0:cy1]
bxs = np.where(band.max(axis=0) > 40)[0]
pad = 36
cx0 = max(0, int(bxs.min()) - pad)
cx1 = min(thin_ref.size[0], int(bxs.max()) + 1 + pad)

fingers = [
    ("thumb", "3_Right_Hand_Thin_Thumb.png"),
    ("index", "3_Right_Hand_Thin_Index.png"),
    ("middle", "3_Right_Hand_Thin_Middle.png"),
    ("ring", "3_Right_Hand_Thin_Ring.png"),
    ("pinky", "3_Right_Hand_Thin_Pinky.png"),
]

side = None
top = None
bot = None
canvas_size = None
tips_local = None
target_w = 720

for key, filename in fingers:
    src = Image.open(inspo / filename).convert("RGBA")
    # Finger layers match Thin size (not taller OrangeTip)
    hand = src.crop((cx0, cy0, min(cx1, src.size[0]), min(cy1, src.size[1])))
    if side is None:
        side = max(48, int(hand.width * 0.045))
        top = max(32, int(hand.height * 0.06))
        bot = max(20, int(hand.height * 0.04))
        canvas_size = (hand.width + side * 2, hand.height + top + bot)
    canvas = Image.new("RGBA", canvas_size, (0, 0, 0, 0))
    canvas.paste(hand, (side, top), hand)
    scale = target_w / canvas.width
    nw, nh = target_w, max(1, int(round(canvas.height * scale)))
    out = canvas.resize((nw, nh), Image.Resampling.LANCZOS)
    path = out_dir / f"piano-hand-{key}.png"
    out.save(path)
    if tips_local is None:
        tips_local = [
            (round((tx - cx0 + side) * scale, 1), round((ty - cy0 + top) * scale, 1))
            for tx, ty in tips
        ]
        print("SIZE", nw, nh)
        print("TIPS", tips_local)
    print("saved", path.name, out.size)

# Also refresh combined piano-hand.png from Thin (non-orange) for fallback
thin_hand = thin_ref.crop((cx0, cy0, cx1, cy1))
canvas = Image.new("RGBA", canvas_size, (0, 0, 0, 0))
canvas.paste(thin_hand, (side, top), thin_hand)
out = canvas.resize((target_w, max(1, int(round(canvas.height * scale)))), Image.Resampling.LANCZOS)
out.save(out_dir / "piano-hand.png")
print("saved piano-hand.png")
