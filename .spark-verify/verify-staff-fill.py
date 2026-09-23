import json
import sys
from playwright.sync_api import sync_playwright

OUT = r'piano-pogo-game\.spark-verify'

def metrics(page):
    return page.evaluate('''() => {
      const panel = document.querySelector('.staff-panel');
      const host = document.querySelector('[data-staff-host]');
      const svg = document.querySelector('.pogo-staff');
      if (!panel || !host || !svg) {
        return { error: 'missing', panel: !!panel, host: !!host, svg: !!svg };
      }
      const pr = panel.getBoundingClientRect();
      const hr = host.getBoundingClientRect();
      const sr = svg.getBoundingClientRect();
      let bbox = null;
      try { bbox = svg.getBBox(); } catch (e) { bbox = { error: String(e) }; }
      const lines = [...svg.querySelectorAll('.staff-line')].map((line) => ({
        x1: +line.getAttribute('x1'),
        x2: +line.getAttribute('x2'),
        y: +line.getAttribute('y1')
      }));
      return {
        href: location.href,
        title: document.querySelector('[data-card-title]') && document.querySelector('[data-card-title]').textContent,
        staffJs: [...document.scripts].map(s => s.src).filter(s => s.includes('lesson.js'))[0] || null,
        panel: { w: +pr.width.toFixed(1), h: +pr.height.toFixed(1) },
        host: { w: +hr.width.toFixed(1), h: +hr.height.toFixed(1) },
        svg: { w: +sr.width.toFixed(1), h: +sr.height.toFixed(1), viewBox: svg.getAttribute('viewBox') },
        bbox,
        lineCount: lines.length,
        lineSpan: lines[0] ? +(lines[0].x2 - lines[0].x1).toFixed(1) : null,
        notes: svg.querySelectorAll('.staff-note').length
      };
    }''')

def shot(page, name):
    path = OUT + '\\' + name
    page.locator('.staff-panel').screenshot(path=path)
    print('SHOT', path, flush=True)
    info = metrics(page)
    print('METRICS', json.dumps(info), flush=True)
    return info

print('Launching Chrome...', flush=True)
p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel='chrome', timeout=20000)
sizes = [
    ('desktop', 1280, 800),
    ('wide', 1600, 900),
    ('narrow', 700, 800),
    ('short', 1280, 560),
]
try:
    for label, w, h in sizes:
        context = browser.new_context(viewport={'width': w, 'height': h})
        page = context.new_page()
        page.goto('http://127.0.0.1:8766/piano-pogo/learn/meet-c', wait_until='networkidle')
        page.wait_for_timeout(800)
        shot(page, 'fill-meet-c-' + label + '.png')
        context.close()

    context = browser.new_context(viewport={'width': 1280, 'height': 800})
    page = context.new_page()
    page.goto('http://127.0.0.1:8766/piano-pogo/learn/find-c-e', wait_until='networkidle')
    page.wait_for_timeout(800)
    shot(page, 'fill-find-c-e-desktop.png')
    context.close()
finally:
    browser.close()
    p.stop()
print('DONE', flush=True)
