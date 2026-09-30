"""Seal Chase fish frames from the sprite sheet in Piano Game Inspo.

1_Seal_Chase_Fish.png  3 in a row, facing left: tail up, tail middle, tail down.

The body is drawn the same in every frame; only the tail swings. Each frame is
placed on a shared canvas with the nose at the same point, so frames swap
without the body jumping. The anchor is the middle of the body (nose to tail
base), which the game puts on the note. Prints SIZE, ANCHOR and BODY for
FISH_FRAME in seal-chase.js.
"""
from pathlib import Path
import numpy as np
from PIL import Image

INSPO = Path(r"Piano Game Inspo")
OUT = Path(r"piano-pogo-game\public\assets\games\fish")
OUT.mkdir(parents=True, exist_ok=True)

sheet = Image.open(INSPO / "1_Seal_Chase_Fish.png").convert("RGBA")
NAMES = ["tail-up", "tail-mid", "tail-down"]
OUT_SCALE = 0.4   # final pixel size relative to the sheet


def frame_boxes(img):
    """Split the sheet on the empty columns between fish."""
    a = np.array(img)[:, :, 3] > 40
    xs = np.nonzero(a.any(axis=0))[0]
    runs, start, prev = [], xs[0], xs[0]
    for x in xs[1:]:
        if x > prev + 20:
            runs.append((start, prev))
            start = x
        prev = x
    runs.append((start, prev))
    boxes = []
    for x0, x1 in runs:
        ys = np.nonzero(a[:, x0:x1 + 1].any(axis=1))[0]
        boxes.append((int(x0), int(ys.min()), int(x1) + 1, int(ys.max()) + 1))
    return boxes


def nose_and_tail(img):
    """Nose = leftmost solid pixels; tail base = narrowest column in the back half."""
    s = np.array(img)[:, :, 3] > 200
    cols = np.nonzero(s.any(axis=0))[0]
    nose_x = cols.min()
    nose_y = np.nonzero(s[:, nose_x:nose_x + 8].any(axis=1))[0].mean()
    heights = [np.ptp(np.nonzero(s[:, i])[0]) if s[:, i].any() else 0 for i in range(s.shape[1])]
    half = s.shape[1] // 2
    tail = min(range(half, int(s.shape[1] * 0.85)), key=lambda i: heights[i])
    return float(nose_x), float(nose_y), float(tail)


boxes = frame_boxes(sheet)
assert len(boxes) == len(NAMES), boxes
frames = {}
for name, box in zip(NAMES, boxes):
    img = sheet.crop(box)
    img = img.resize((round(img.width * OUT_SCALE), round(img.height * OUT_SCALE)), Image.Resampling.LANCZOS)
    frames[name] = (img,) + nose_and_tail(img)

# Anchor x: the middle frame's body centre, measured from the nose.
_, mid_nx, _, mid_tail = frames["tail-mid"]
body = mid_tail - mid_nx
left = max(nx for _, nx, _, _ in frames.values())
right = max(img.width - nx for img, nx, _, _ in frames.values())
top = max(ny for _, _, ny, _ in frames.values())
bottom = max(img.height - ny for img, _, ny, _ in frames.values())
W, H = int(np.ceil(left + right)), int(np.ceil(top + bottom))
for name, (img, nx, ny, _) in frames.items():
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    canvas.paste(img, (int(round(left - nx)), int(round(top - ny))), img)
    canvas.save(OUT / (name + ".png"), optimize=True)
print("SIZE", W, H)
print("ANCHOR", round(left + body / 2, 1), round(top, 1))
print("BODY", round(body, 1))
