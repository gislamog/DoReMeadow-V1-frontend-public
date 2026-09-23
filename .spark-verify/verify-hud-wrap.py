import json
from playwright.sync_api import sync_playwright

BOX = '''() => {
  const quit = document.querySelector('.lesson-quit').getBoundingClientRect();
  const steps = document.querySelector('.lesson-steps').getBoundingClientRect();
  const tools = document.querySelector('.lesson-tools').getBoundingClientRect();
  const overlap = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
  const zQuit = getComputedStyle(document.querySelector('.lesson-quit')).zIndex;
  return {
    quit: { left: Math.round(quit.left), right: Math.round(quit.right), top: Math.round(quit.top), z: zQuit },
    steps: { left: Math.round(steps.left), right: Math.round(steps.right), top: Math.round(steps.top), bottom: Math.round(steps.bottom), width: Math.round(steps.width), height: Math.round(steps.height) },
    toolsLeft: Math.round(tools.left),
    overlapQuit: overlap(quit, steps),
    overlapTools: overlap(tools, steps),
    wrapped: steps.height > 40
  };
}'''

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    results = {}
    for name, width in [('wide', 1280), ('mid', 980), ('narrow', 760)]:
        page = browser.new_page(viewport={'width': width, 'height': 900})
        page.goto('http://127.0.0.1:8080/piano-pogo/learn/c-e-or-g', wait_until='networkidle')
        page.wait_for_timeout(400)
        results[name] = page.evaluate(BOX)
        page.screenshot(path=r'piano-pogo-game\.spark-verify\hud-%s.png' % name, full_page=False)
        page.close()
    browser.close()
print(json.dumps(results, indent=2))
