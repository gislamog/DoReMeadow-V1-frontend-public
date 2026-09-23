"""Thin hand for display; OrangeTip for tip mapping only.

Crop tightly around tips (with outline margin) so tip-span / width stays
high — otherwise layout scales the bitmap wider than the keys and the
lesson card clips left/right.
"""
from PIL import Image, ImageDraw
import numpy as np
from pathlib import Path

thin = Image.open(
    r"Piano Game Inspo\3_Right_Hand_Thin.png"
).convert("RGBA")
otip = Image.open(
    r"Piano Game Inspo\3_Right_Hand_Thin_OrangeTip.png"
).convert("RGBA")
out_png = Path(r"piano-pogo-game\public\assets\piano-hand.png")
preview = Path(r"piano-pogo-game\.spark-verify\hand-thin-preview.png")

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
    (sum(x for x, _ in pts) / len(pts), sum(y for _, y in pts) / len(pts))
    for pts in clusters
]
for t in tips:
    print(f"map tip ({t[0]:.1f}, {t[1]:.1f})")

thin_a = np.array(thin)[:, :, 3]
safe_y = 687  # below this, source palm hits canvas L/R
tip_top = min(y for _, y in tips)
tip_span_x = tips[-1][0] - tips[0][0]
pad_top = int(round(tip_span_x * 0.06))
cy0 = max(0, int(tip_top - pad_top))
cy1 = min(safe_y + 1, thin.size[1])

# Outline extends past tip centers — measure how far in this band.
band = thin_a[cy0:cy1, :]
bxs = np.where(band.max(axis=0) > 40)[0]
content_x0, content_x1 = int(bxs.min()), int(bxs.max()) + 1
# Extra margin beyond content so strokes aren't flush with the bitmap edge
edge_pad = 24
cx0 = max(0, content_x0 - edge_pad)
cx1 = min(thin.size[0], content_x1 + edge_pad)

# If content is much wider than tip span (empty margins), prefer tip±outline.
# Keep tipSpan/width >= ~0.82 so card overflow doesn't clip.
tip_pad_l = tips[0][0] - content_x0
tip_pad_r = content_x1 - tips[-1][0]
print("outline beyond tips L/R", round(tip_pad_l, 1), round(tip_pad_r, 1))
print("crop", cx0, cy0, cx1, cy1, "tipSpan/w", round(tip_span_x / (cx1 - cx0), 3))

crop = thin.crop((cx0, cy0, cx1, cy1))
target_w = 720
scale = target_w / crop.width
nw, nh = target_w, max(1, int(round(crop.height * scale)))
resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
resized.save(out_png)

tips_local = [
    (round((tx - cx0) * scale, 1), round((ty - cy0) * scale, 1))
    for tx, ty in tips
]
print("saved", resized.size, "tipSpan/w", round((tips_local[-1][0] - tips_local[0][0]) / nw, 3))
print("TIPS", tips_local)

prev = Image.new("RGBA", (resized.width + 40, resized.height + 40), (30, 36, 48, 255))
prev.paste(resized, (20, 20), resized)
draw = ImageDraw.Draw(prev)
draw.rectangle((20, 20, 19 + resized.width, 19 + resized.height), outline=(255, 90, 90), width=2)
for tx, ty in tips_local:
    draw.ellipse((20 + tx - 4, 20 + ty - 4, 20 + tx + 4, 20 + ty + 4), outline=(0, 255, 120), width=2)
prev.save(preview)
