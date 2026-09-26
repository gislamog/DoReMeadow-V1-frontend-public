"""Meet C hand: same placement/scale as the old strip, but extended down the
palm and forearm so the viewport (not the bitmap) decides where it's cut.

Mapping is derived from the old 720x248 asset's tips so the fingertips land
exactly where they did before.
"""
from PIL import Image
from pathlib import Path

src = Image.open(
    r"Piano Game Inspo\3_Right_Hand_Thin.png"
).convert("RGBA")
out_png = Path(r"piano-pogo-game\public\assets\piano-hand.png")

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
scaled = src.resize((int(round(src.width * s)), int(round(src.height * s))), Image.Resampling.LANCZOS)
canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
canvas.paste(scaled, (int(round(-sx0 * s)), int(round(-sy0 * s))), scaled)
canvas.save(out_png)

tips = [(round((x - sx0) * s, 1), round((y - sy0) * s, 1)) for x, y in src_tips]
print("SIZE", W, H)
print("TIPS", tips)
