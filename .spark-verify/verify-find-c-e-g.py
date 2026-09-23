import json
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8080/piano-pogo/learn/find-c-e-g'
SHOT = r'piano-pogo-game\.spark-verify\find-c-e-g-s1.png'
SHOT2 = r'piano-pogo-game\.spark-verify\find-c-e-g-s2.png'

INSPECT = '''() => {
  const keys = [...document.querySelectorAll('.piano-key')];
  return {
    title: ((document.querySelector('[data-hud-title]') || {}).textContent || '').trim(),
    card: ((document.querySelector('.lesson-card h2, [data-card-title]') || {}).textContent || '').trim(),
    help: ((document.querySelector('[data-help]') || {}).textContent || '').trim(),
    letters: keys.map((el) => (el.textContent || '').trim()),
    hints: keys.filter((el) => el.classList.contains('is-hint')).map((el) => (el.textContent || '').trim()),
    noteLetters: [...document.querySelectorAll('.staff-note-letter')].map((el) => (el.textContent || '').trim()),
    noteCount: document.querySelectorAll('.staff-note').length
  };
}'''

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    page.goto(URL, wait_until='networkidle')
    page.wait_for_timeout(600)
    stage1 = page.evaluate(INSPECT)
    page.screenshot(path=SHOT, full_page=False)

    for note in ['treble_c', 'treble_e', 'treble_g', 'treble_c', 'treble_e', 'treble_g']:
        page.click('.piano-key[data-note="%s"]' % note)
        page.wait_for_timeout(250)
    page.wait_for_timeout(900)
    stage2 = page.evaluate(INSPECT)
    page.screenshot(path=SHOT2, full_page=False)

    page.click('.piano-key[data-note="treble_c"]')
    page.wait_for_timeout(350)
    after_c = page.evaluate('''() => ({
      done: document.querySelectorAll('.staff-note.is-done').length,
      current: document.querySelector('.staff-note.is-current') && document.querySelector('.staff-note.is-current').getAttribute('data-index'),
      hints: [...document.querySelectorAll('.piano-key.is-hint')].map((el) => el.textContent.trim())
    })''')
    browser.close()

print(json.dumps({'stage1': stage1, 'stage2': stage2, 'afterC': after_c, 'shot1': SHOT, 'shot2': SHOT2}, indent=2))
