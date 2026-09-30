"""Seal Chase seal frames from the two sprite sheets in Piano Game Inspo.

1_Seal_Chase.png   4 in a row, back tilted up: regular, paw up, happy (mouth
                   open), eyes closed + paws together.
1_Seal_Chase_2.png 2x2: flat paws midway, flat paws back / going down (a, b).

The sheets draw the seal at different scales, so every frame is scaled to the
same eye size, then placed on a shared canvas with the head (nose area) at the
same point. The game puts that point on the note, so poses can swap without
the head jumping. Prints SIZE and ANCHOR for SEAL_FRAME in seal-chase.js.
"""
from pathlib import Path
import numpy as np
from PIL import Image

INSPO = Path(r"Piano Game Inspo")
OUT = Path(r"piano-pogo-game\public\assets\games\seal")
OUT.mkdir(parents=True, exist_ok=True)

s1 = Image.open(INSPO / "1_Seal_Chase.png").convert("RGBA")
s2 = Image.open(INSPO / "1_Seal_Chase_2.png").convert("RGBA")
FRAMES = {
    "up-regular": (s1, (27, 201, 551, 507)),
    "up-paw": (s1, (578, 201, 1101, 507)),
    "up-happy": (s1, (1125, 201, 1650, 507)),
    "up-closed": (s1, (1668, 201, 2166, 507)),
    "flat-mid": (s2, (52, 159, 733, 439)),
    "flat-back": (s2, (816, 159, 1502, 439)),
    "down-a": (s2, (52, 510, 733, 963)),
    "down-b": (s2, (816, 510, 1502, 963)),
}
EYE_REF = "flat-mid"   # the eyes-closed frame has no open eye, so it borrows its sheet's scale
OUT_SCALE = 0.42       # final pixel size relative to the reference frame


def eye_area(img):
    a = np.array(img).astype(int)
    r, g, b, al = a[:, :, 0], a[:, :, 1], a[:, :, 2], a[:, :, 3]
    iris = (al > 200) & (b > r + 12) & (b < 130) & (r < 90)
    return int(iris.sum())


def head_anchor(img):
    """Nose area: the rightmost solid columns (whiskers are thin/soft)."""
    a = np.array(img)[:, :, 3]
    solid = a > 230
    cols = np.nonzero(solid.any(axis=0))[0]
    right = cols.max()
    band = solid[:, max(0, right - 40):right + 1]
    ys = np.nonzero(band.any(axis=1))[0]
    return float(right), float(ys.mean())


crops = {name: sheet.crop(box) for name, (sheet, box) in FRAMES.items()}
# One scale per sheet (a sheet is drawn at one size): match its average open-eye
# area to the reference sheet's. The eyes-closed frame is skipped when averaging.
sheet_eyes = {}
for name, img in crops.items():
    eye = eye_area(img)
    if eye >= 200:
        sheet_eyes.setdefault(id(FRAMES[name][0]), []).append(eye)
ref_mean = np.mean(sheet_eyes[id(FRAMES[EYE_REF][0])])
sheet_scale = {k: (ref_mean / np.mean(v)) ** 0.5 for k, v in sheet_eyes.items()}
scaled = {}
for name, img in crops.items():
    eye = eye_area(img)
    scale = sheet_scale[id(FRAMES[name][0])] * OUT_SCALE
    small = img.resize((round(img.width * scale), round(img.height * scale)), Image.Resampling.LANCZOS)
    ax, ay = head_anchor(small)
    scaled[name] = (small, ax, ay)
    print(name, "eye", eye, "scale", round(scale, 3), "size", small.size)

# Shared canvas: every frame's anchor lands on (AX, AY).
left = max(ax for _, ax, _ in scaled.values())
right = max(img.width - ax for img, ax, _ in scaled.values())
top = max(ay for _, _, ay in scaled.values())
bottom = max(img.height - ay for img, _, ay in scaled.values())
W, H = int(np.ceil(left + right)), int(np.ceil(top + bottom))
AX, AY = left, top
for name, (img, ax, ay) in scaled.items():
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    canvas.paste(img, (int(round(AX - ax)), int(round(AY - ay))), img)
    canvas.save(OUT / (name + ".png"), optimize=True)
print("SIZE", W, H)
print("ANCHOR", round(AX, 1), round(AY, 1))
