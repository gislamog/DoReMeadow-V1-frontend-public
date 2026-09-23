from pathlib import Path

app = Path(r"piano-pogo-game\public\assets\app.css")
css = app.read_text(encoding="utf-8")

old_coins = """.coins {
  display: inline-flex; align-items: center; gap: 6px;
  min-height: 48px;
  padding: 6px 16px 6px 6px;"""
new_coins = """.coins {
  display: inline-flex; align-items: center; gap: 6px;
  min-height: 48px;
  padding: 6px 20px;"""
if old_coins not in css:
    raise SystemExit("coins block not found")
css = css.replace(old_coins, new_coins, 1)

old_settings = """.settings {
  display: inline-flex; align-items: center; gap: 6px;
  min-height: 48px;
  padding: 6px 16px 6px 6px;"""
new_settings = """.settings {
  display: inline-flex; align-items: center; gap: 6px;
  min-height: 48px;
  padding: 6px 20px;"""
if old_settings not in css:
    raise SystemExit("settings block not found")
css = css.replace(old_settings, new_settings, 1)

old_mq = """  .coins { min-height: 40px; padding: 4px 12px 4px 4px; font-size: 15px; }
  .coins-icon, .coins-icon img { width: 26px; height: 26px; }
  .settings { min-height: 40px; padding: 4px 12px 4px 4px; font-size: 15px; }"""
new_mq = """  .coins { min-height: 40px; padding: 4px 20px; font-size: 15px; }
  .coins-icon, .coins-icon img { width: 26px; height: 26px; }
  .settings { min-height: 40px; padding: 4px 20px; font-size: 15px; }"""
if old_mq not in css:
    raise SystemExit("compact padding not found")
css = css.replace(old_mq, new_mq, 1)

app.write_text(css, encoding="utf-8")
print("css updated")

root = Path(r"piano-pogo-game\public")
for path in root.rglob("*.html"):
    text = path.read_text(encoding="utf-8")
    if "app.css?v=35" in text:
        path.write_text(text.replace("app.css?v=35", "app.css?v=36"), encoding="utf-8")
        print("version", path.name)
