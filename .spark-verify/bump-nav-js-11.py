from pathlib import Path

root = Path(r"piano-pogo-game\public")
seen = set()
for path in root.rglob("*.html"):
    key = str(path.resolve())
    if key in seen:
        continue
    seen.add(key)
    text = path.read_text(encoding="utf-8")
    if "nav.js?v=10" in text:
        path.write_text(text.replace("nav.js?v=10", "nav.js?v=11"), encoding="utf-8")
        print("version", path.name)
