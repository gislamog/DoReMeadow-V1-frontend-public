from pathlib import Path
import re

roots = [
    Path(r"piano-pogo-game\public"),
    Path(r"piano-pogo-game\piano-pogo"),
]
seen = set()
html_re = re.compile(
    r'(<a class="settings" href="/piano-pogo/settings" data-nav="settings")(?: aria-label="Settings")?>'
    r'(\s*)(<span class="settings-icon" aria-hidden="true">\s*'
    r'<img src="/piano-pogo/assets/Settings.png" alt="" width="26" height="26">\s*</span>)'
    r'(\s*)(</a>)',
    re.DOTALL,
)

def html_repl(match):
    indent = match.group(4)
    return (
        match.group(1) + ">"
        + match.group(2) + match.group(3)
        + indent + '<span class="nav-label">Settings</span>'
        + indent + match.group(5)
    )

for root in roots:
    for path in root.rglob("*.html"):
        key = str(path.resolve())
        if key in seen:
            continue
        seen.add(key)
        text = path.read_text(encoding="utf-8")
        new, n = html_re.subn(html_repl, text)
        if n:
            if "app.css?v=33" in new:
                new = new.replace("app.css?v=33", "app.css?v=34")
            path.write_text(new, encoding="utf-8")
            print(f"html {n} {path}")
        elif "app.css?v=33" in text:
            path.write_text(text.replace("app.css?v=33", "app.css?v=34"), encoding="utf-8")
            print("version", path)

css_path = Path(r"piano-pogo-game\public\assets\app.css")
css = css_path.read_text(encoding="utf-8")
old = """.settings {
  display: inline-flex; align-items: center; justify-content: center;
  width: 48px; height: 48px; padding: 0;
  border-radius: 50%;
  background: #fff;
  color: #7f93a8;
  box-shadow: 0 8px 22px rgb(16 84 115 / 0.12);
  transition: transform 160ms ease, box-shadow 160ms ease;
}
.settings:hover { transform: translateY(-1px); box-shadow: 0 10px 24px rgb(16 84 115 / 0.16); }
.settings.active,
#nav-mount[data-active="settings"] .settings {
  box-shadow: 0 0 0 3px #c8eef8, 0 8px 22px rgb(16 84 115 / 0.12);
}
.settings-icon { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; }
.settings-icon img { width: 100%; height: 100%; object-fit: contain; display: block; }"""
new = """.settings {
  display: inline-flex; align-items: center; gap: 6px;
  min-height: 48px;
  padding: 6px 16px 6px 6px;
  border-radius: 100px;
  background: #fff;
  color: #1d4b6e;
  font-weight: 800;
  font-size: 16px;
  white-space: nowrap;
  box-shadow: 0 8px 22px rgb(16 84 115 / 0.12);
  transition: transform 160ms ease, box-shadow 160ms ease, background 160ms ease;
}
.settings:hover { transform: translateY(-1px); box-shadow: 0 10px 24px rgb(16 84 115 / 0.16); }
.settings.active,
#nav-mount[data-active="settings"] .settings {
  background: #c8eef8;
  box-shadow: 0 8px 22px rgb(16 84 115 / 0.12);
}
.settings-icon { display: inline-flex; align-items: center; justify-content: center; width: 32px; height: 32px; }
.settings-icon img { width: 100%; height: 100%; object-fit: contain; display: block; }"""
if old not in css:
    raise SystemExit("desktop settings css not found")
css = css.replace(old, new, 1)

old_mq = """  .settings { width: 40px; height: 40px; }
  .settings-icon { width: 22px; height: 22px; }"""
new_mq = """  .settings { min-height: 40px; padding: 4px 12px 4px 4px; font-size: 15px; }
  .settings-icon, .settings-icon img { width: 26px; height: 26px; }"""
if old_mq not in css:
    raise SystemExit("mobile settings css not found")
css = css.replace(old_mq, new_mq, 1)

narrow = """@media (max-width: 700px) {
  .app-screen { padding: calc(84px + env(safe-area-inset-top)) 12px 40px; }
  #nav-mount { padding-inline: 12px; }
  .topbar { padding: 3px 12px; }"""
narrow_new = """@media (max-width: 700px) {
  .settings .nav-label { display: none; }
  .settings { min-width: 40px; min-height: 40px; padding: 4px; }
  .app-screen { padding: calc(84px + env(safe-area-inset-top)) 12px 40px; }
  #nav-mount { padding-inline: 12px; }
  .topbar { padding: 3px 12px; }"""
if narrow not in css:
    raise SystemExit("700px media query not found")
css = css.replace(narrow, narrow_new, 1)

css_path.write_text(css, encoding="utf-8")
print("css updated")
