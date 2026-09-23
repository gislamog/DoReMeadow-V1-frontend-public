from pathlib import Path

root = Path(r"piano-pogo-game\public")
old = 'class="settings" href="/piano-pogo/settings" data-nav="settings">'
new = 'class="settings" href="/piano-pogo/settings" data-nav="settings" aria-label="Settings">'
for path in root.rglob("*.html"):
    text = path.read_text(encoding="utf-8")
    if old in text:
        path.write_text(text.replace(old, new), encoding="utf-8")
        print("aria", path)
