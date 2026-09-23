import json
from playwright.sync_api import sync_playwright

INSPECT = '''() => {
  const keys = [...document.querySelectorAll('.piano-key')];
  return {
    title: ((document.querySelector('[data-hud-title]') || {}).textContent || '').trim(),
    steps: document.querySelectorAll('.lesson-step').length,
    letters: keys.map((el) => (el.textContent || '').trim()).join(''),
    hints: keys.filter((el) => el.classList.contains('is-hint')).map((el) => el.getAttribute('aria-label')),
    noteLetters: [...document.querySelectorAll('.staff-note-letter')].map((el) => (el.textContent || '').trim())
  };
}'''

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    page.goto('http://127.0.0.1:8080/piano-pogo/learn/find-c-e-g', wait_until='networkidle')
    page.wait_for_timeout(500)
    find = page.evaluate(INSPECT)
    page.screenshot(path=r'piano-pogo-game\.spark-verify\find-ceg-split.png', full_page=False)
    page.goto('http://127.0.0.1:8080/piano-pogo/learn/c-e-or-g', wait_until='networkidle')
    page.wait_for_timeout(500)
    quiz = page.evaluate(INSPECT)
    page.screenshot(path=r'piano-pogo-game\.spark-verify\ce-or-g.png', full_page=False)
    browser.close()

print(json.dumps({'find': find, 'quiz': quiz}, indent=2))
