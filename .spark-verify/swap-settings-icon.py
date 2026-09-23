from pathlib import Path
import re
import shutil

src = Path(r"Piano Game Inspo\3_Settings.png")
dests = [
    Path(r"piano-pogo-game\public\assets\Settings.png"),
    Path(r"piano-pogo-game\piano-pogo\assets\Settings.png"),
]
copied = set()
for dest in dests:
    key = str(dest.resolve())
    dest.parent.mkdir(parents=True, exist_ok=True)
    if key in copied:
        continue
    shutil.copy2(src, dest)
    copied.add(key)
    print("copied", dest, dest.stat().st_size)

img = '<img src="/piano-pogo/assets/Settings.png" alt="" width="26" height="26">'
svg_re = re.compile(
    r'<svg viewBox="0 0 24 24" fill="none"><path d="M10\.15 3\.6h3\.7.*?</svg>',
    re.DOTALL,
)

roots = [
    Path(r"piano-pogo-game\public"),
    Path(r"piano-pogo-game\piano-pogo"),
]
seen = set()
for root in roots:
    for path in root.rglob("*.html"):
        key = str(path.resolve())
        if key in seen:
            continue
        seen.add(key)
        text = path.read_text(encoding="utf-8")
        new, n = svg_re.subn(img, text)
        if n:
            path.write_text(new, encoding="utf-8")
            print(f"replaced {n} in {path}")

old = (
    ".settings-icon { display: inline-flex; width: 26px; height: 26px; }\n"
    ".settings-icon svg { width: 100%; height: 100%; }"
)
newcss = (
    ".settings-icon { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; }\n"
    ".settings-icon img { width: 100%; height: 100%; object-fit: contain; display: block; }"
)
css_seen = set()
for css in [
    Path(r"piano-pogo-game\public\assets\app.css"),
    Path(r"piano-pogo-game\piano-pogo\assets\app.css"),
]:
    key = str(css.resolve())
    if key in css_seen:
        continue
    css_seen.add(key)
    text = css.read_text(encoding="utf-8")
    if old not in text:
        raise SystemExit("css pattern missing in " + str(css))
    css.write_text(text.replace(old, newcss, 1), encoding="utf-8")
    print("css updated", css)

for root in roots:
    for path in root.rglob("*.html"):
        text = path.read_text(encoding="utf-8")
        if "app.css?v=31" in text:
            path.write_text(text.replace("app.css?v=31", "app.css?v=32"), encoding="utf-8")
            print("version", path)
