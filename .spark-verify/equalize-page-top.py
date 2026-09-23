from pathlib import Path

app = Path(r"piano-pogo-game\public\assets\app.css")
learn = Path(r"piano-pogo-game\public\assets\learn.css")

css = app.read_text(encoding="utf-8")
old_pad = "padding: calc(118px + env(safe-area-inset-top)) clamp(18px, 6.4vw, 110px) 40px;"
new_pad = "padding: calc(190px + env(safe-area-inset-top)) clamp(18px, 6.4vw, 110px) 40px;"
if old_pad not in css:
    raise SystemExit("app-screen padding not found: " + repr([ln for ln in css.splitlines() if "padding: calc" in ln][:5]))
css = css.replace(old_pad, new_pad, 1)

old_intro = """.learn-intro {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; flex-wrap: wrap;
  margin-top: clamp(20px, 3.5vh, 36px);
}"""
new_intro = """.learn-intro {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 24px; flex-wrap: wrap;
  margin-top: 0;
}"""
if old_intro not in css:
    raise SystemExit("learn-intro block not found")
css = css.replace(old_intro, new_intro, 1)

old_mq = ".app-screen { padding: calc(84px + env(safe-area-inset-top)) 12px 40px; }"
new_mq = ".app-screen { padding: calc(140px + env(safe-area-inset-top)) 12px 40px; }"
if old_mq not in css:
    raise SystemExit("700px app-screen padding not found")
css = css.replace(old_mq, new_mq, 1)
app.write_text(css, encoding="utf-8")
print("app.css updated")

lc = learn.read_text(encoding="utf-8")
old_learn = """.learn-page .learn-intro {
  align-items: center;
  margin-top: clamp(56px, 8vh, 96px);
  margin-bottom: 8px;
}"""
new_learn = """.learn-page .learn-intro {
  align-items: center;
  margin-top: 0;
  margin-bottom: 8px;
}"""
if old_learn not in lc:
    raise SystemExit("learn-page intro not found")
learn.write_text(lc.replace(old_learn, new_learn, 1), encoding="utf-8")
print("learn.css updated")

root = Path(r"piano-pogo-game\public")
for path in root.rglob("*.html"):
    text = path.read_text(encoding="utf-8")
    orig = text
    text = text.replace("app.css?v=34", "app.css?v=35")
    text = text.replace("learn.css?v=90", "learn.css?v=91")
    if text != orig:
        path.write_text(text, encoding="utf-8")
        print("version", path.name)
