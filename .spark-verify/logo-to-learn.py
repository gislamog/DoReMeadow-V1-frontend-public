from pathlib import Path

root = Path(r"piano-pogo-game\public")
old = '<a class="brand" href="/piano-pogo/home" data-nav="home" aria-label="Piano Pogo home">'
new = '<a class="brand" href="/piano-pogo/learn" data-nav="learn" aria-label="Piano Pogo">'
old_lesson = '<a class="brand" href="/piano-pogo/learn" aria-label="Piano Pogo home">'
new_lesson = '<a class="brand" href="/piano-pogo/learn" aria-label="Piano Pogo">'

seen = set()
for path in root.rglob("*.html"):
    key = str(path.resolve())
    if key in seen:
        continue
    seen.add(key)
    text = path.read_text(encoding="utf-8")
    orig = text
    text = text.replace(old, new)
    text = text.replace(old_lesson, new_lesson)
    if text != orig:
        path.write_text(text, encoding="utf-8")
        print("updated", path.name)
