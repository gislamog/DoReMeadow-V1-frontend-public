from pathlib import Path

css = Path(r"piano-pogo-game\public\assets\app.css")
text = css.read_text(encoding="utf-8")
old = "transform: rotate(-6deg);"
new = "transform: rotate(-2deg);"
if old not in text:
    raise SystemExit("rotate rule not found")
css.write_text(text.replace(old, new, 1), encoding="utf-8")
print("css updated")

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
        html = path.read_text(encoding="utf-8")
        if "app.css?v=32" in html:
            path.write_text(html.replace("app.css?v=32", "app.css?v=33"), encoding="utf-8")
            print("version", path)
