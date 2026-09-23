import json
from playwright.sync_api import sync_playwright

PRESS = '''(note) => {
  const key = document.querySelector('.piano-key[data-note="' + note + '"]');
  if (!key) throw new Error('missing ' + note);
  key.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, isPrimary: true }));
  key.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, isPrimary: true }));
}'''

STEPS = '''() => [...document.querySelectorAll('.lesson-step')].map((el) => ({
  text: el.textContent.trim(),
  done: el.classList.contains('is-done'),
  retry: el.classList.contains('is-retry'),
  current: el.classList.contains('is-current')
}))'''

HEAR = '''() => {
  const btn = document.querySelector('.hear-btn');
  const r = btn.getBoundingClientRect();
  return { w: Math.round(r.width), h: Math.round(r.height), label: (btn.innerText || '').replace(/\\s+/g, ' ').trim() };
}'''

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    logs = []
    page.on('pageerror', lambda e: logs.append(str(e)))
    page.goto('http://127.0.0.1:8080/piano-pogo/learn/find-c-e', wait_until='networkidle')
    page.wait_for_timeout(800)
    print('FIND', page.url, page.evaluate('() => document.querySelectorAll(".piano-key").length'), flush=True)
    hear_c = page.evaluate(HEAR)
    page.evaluate(PRESS, 'treble_c')
    page.wait_for_timeout(300)
    after_c = page.evaluate(STEPS)
    hear_e = page.evaluate(HEAR)
    page.evaluate(PRESS, 'treble_d')
    page.wait_for_timeout(200)
    page.evaluate(PRESS, 'treble_e')
    page.wait_for_timeout(300)
    after_e = page.evaluate(STEPS)

    page.goto('http://127.0.0.1:8080/piano-pogo/learn/meet-c', wait_until='networkidle')
    page.wait_for_timeout(800)
    page.evaluate(PRESS, 'treble_d')
    page.wait_for_timeout(180)
    page.evaluate(PRESS, 'treble_c')
    page.wait_for_timeout(300)
    meet = page.evaluate(STEPS)
    browser.close()

print(json.dumps({
    'logs': logs,
    'hearC': hear_c,
    'hearE': hear_e,
    'hearWidthSame': hear_c['w'] == hear_e['w'] and hear_c['h'] == hear_e['h'],
    'findAfterC': after_c[:3],
    'findAfterRetryE': after_e[:3],
    'meetAfterRetry': meet
}, indent=2))
