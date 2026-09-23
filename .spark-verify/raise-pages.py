from pathlib import Path

app = Path(r"piano-pogo-game\public\assets\app.css")
css = app.read_text(encoding="utf-8")
old = "padding: calc(190px + env(safe-area-inset-top)) clamp(18px, 6.4vw, 110px) 40px;"
new = "padding: calc(152px + env(safe-area-inset-top)) clamp(18px, 6.4vw, 110px) 40px;"
if old not in css:
    raise SystemExit("desktop padding not found")
css = css.replace(old, new, 1)
old_m = ".app-screen { padding: calc(140px + env(safe-area-inset-top)) 12px 40px; }"
new_m = ".app-screen { padding: calc(118px + env(safe-area-inset-top)) 12px 40px; }"
if old_m not in css:
    raise SystemExit("mobile padding not found")
css = css.replace(old_m, new_m, 1)
app.write_text(css, encoding="utf-8")
print("css updated")
print(repr([ln for ln in css.splitlines() if "app-screen" in ln or ("padding: calc(" in ln and "safe-area" in ln)][:6]))

root = Path(r"piano-pogo-game\public")
seen = set()
for path in root.rglob("*.html"):
    key = str(path.resolve())
    if key in seen:
        continue
    seen.add(key)
    text = path.read_text(encoding="utf-8")
    if "app.css?v=36" in text:
        path.write_text(text.replace("app.css?v=36", "app.css?v=37"), encoding="utf-8")
        print("version", path.name)
