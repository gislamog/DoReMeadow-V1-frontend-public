from PIL import Image
import numpy as np
from pathlib import Path

base = Image.open(r'Piano Game Inspo\3_Right_Hand_1.png').convert('RGBA')
orange_src = Image.open(r'Piano Game Inspo\3_Right_Hand_OrangeFingertips.png').convert('RGBA')
oa = np.array(orange_src)

tips0 = [
    (145.3, 185.6),
    (298.6, 16.3),
    (340.2, 35.8),
    (456.4, 38.1),
    (554.2, 49.8),
]

r, g, b, a = oa[:, :, 0], oa[:, :, 1], oa[:, :, 2], oa[:, :, 3]
is_o = (r > 180) & (g > 70) & (g < 180) & (b < 80) & (a > 80)
H2, W2 = is_o.shape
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
            if 0 <= ny < H2 and 0 <= nx < W2 and is_o[ny, nx] and not visited[ny, nx]:
                visited[ny, nx] = True
                stack.append((ny, nx))
    clusters.append(pts)
clusters.sort(key=lambda p: sum(x for x, _ in p) / len(p))
assert len(clusters) == 5


def crop_circle(pts):
    xs = [x for x, _ in pts]
    ys = [y for _, y in pts]
    pad = 2
    x0, x1 = min(xs) - pad, max(xs) + pad
    y0, y1 = min(ys) - pad, max(ys) + pad
    x0 = max(0, x0)
    y0 = max(0, y0)
    x1 = min(W2 - 1, x1)
    y1 = min(H2 - 1, y1)
    crop = orange_src.crop((x0, y0, x1 + 1, y1 + 1)).convert('RGBA')
    arr = np.array(crop)
    rr, gg, bb, aa = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    keep = (rr > 160) & (gg > 50) & (gg < 200) & (bb < 100) & (aa > 40)
    arr[~keep] = [0, 0, 0, 0]
    cx = sum(xs) / len(xs) - x0
    cy = sum(ys) / len(ys) - y0
    return Image.fromarray(arr), cx, cy, max(xs) - min(xs) + 1


# Size circles like OrangeFingertips relative to tip span, but cap so
# index/middle (41.6px apart) don't merge into one blob.
span = tips0[-1][0] - tips0[0][0]
min_gap = min(tips0[i + 1][0] - tips0[i][0] for i in range(4))
diam = min(0.124 * span, 0.78 * min_gap)
pad_top = max(0, int(np.ceil(diam / 2 + 4 - tips0[1][1])))
print('diam', round(diam, 1), 'pad_top', pad_top, 'min_gap', round(min_gap, 1))

W, H = base.size
out = Image.new('RGBA', (W, H + pad_top), (0, 0, 0, 0))
out.paste(base, (0, pad_top), base)
target = [(x, y + pad_top) for x, y in tips0]

for i, pts in enumerate(clusters):
    circ, lcx, lcy, src_d = crop_circle(pts)
    scale = diam / float(src_d)
    nw = max(1, int(round(circ.width * scale)))
    nh = max(1, int(round(circ.height * scale)))
    circ = circ.resize((nw, nh), Image.Resampling.LANCZOS)
    lcx *= scale
    lcy *= scale
    tx, ty = target[i]
    paste_x = int(round(tx - lcx))
    paste_y = int(round(ty - lcy))
    out.paste(circ, (paste_x, paste_y), circ)
    print(f'finger {i}: {nw}x{nh} tip ({tx:.1f},{ty:.1f})')

path = Path(r'piano-pogo-game\public\assets\piano-hand.png')
out.save(path)
print('saved', out.size)
print('TIPS', [(round(x, 1), round(y, 1)) for x, y in target])

# verify clusters
arr = np.array(out)
rr, gg, bb, aa = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
is_o2 = (rr > 180) & (gg > 70) & (gg < 180) & (bb < 80) & (aa > 80)
H, W = is_o2.shape
visited = np.zeros_like(is_o2, dtype=bool)
ys, xs = np.where(is_o2)
clusters2 = []
for y, x in zip(ys, xs):
    if visited[y, x]:
        continue
    stack = [(y, x)]
    visited[y, x] = True
    pts = []
    while stack:
        cy, cx = stack.pop()
        pts.append((cx, cy))
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < H and 0 <= nx < W and is_o2[ny, nx] and not visited[ny, nx]:
                visited[ny, nx] = True
                stack.append((ny, nx))
    clusters2.append(pts)
print('result clusters', len(clusters2))
for pts in sorted(clusters2, key=lambda p: sum(x for x, _ in p) / len(p)):
    xs = [x for x, _ in pts]
    ys = [y for _, y in pts]
    print(f'  cx={sum(xs)/len(xs):.1f} cy={sum(ys)/len(ys):.1f} n={len(pts)}')

prev = Image.new('RGBA', out.size, (20, 20, 24, 255))
prev.alpha_composite(out)
prev.crop((80, 0, 620, 320)).save(
    r'piano-pogo-game\.spark-verify\hand-orange-preview.png'
)
