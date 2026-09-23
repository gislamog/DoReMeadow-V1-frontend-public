import json
from playwright.sync_api import sync_playwright

URLS = {
    'meet-c': 'http://127.0.0.1:8080/piano-pogo/learn/meet-c',
    'find-c-e': 'http://127.0.0.1:8080/piano-pogo/learn/find-c-e',
    'c-or-e': 'http://127.0.0.1:8080/piano-pogo/learn/c-or-e',
}

SCRIPT = '''() => {
  const keys = [...document.querySelectorAll('.piano-key')];
  const letters = keys.map((el) => (el.textContent || '').trim());
  const colors = keys.map((el) => getComputedStyle(el).color);
  const hints = keys.filter((el) => el.classList.contains('is-hint')).map((el) => (el.textContent || '').trim());
  const noteLetters = [...document.querySelectorAll('.staff-note-letter')].map((el) => (el.textContent || '').trim());
  const title = (document.querySelector('[data-hud-title]') || {}).textContent || '';
  const help = (document.querySelector('[data-help]') || {}).textContent || '';
  return {
    title: title.trim(),
    help: help.trim(),
    letters,
    colors,
    hints,
    noteLetters,
    noteCount: document.querySelectorAll('.staff-note').length
  };
}'''

def inspect(page, name):
    page.goto(URLS[name], wait_until='networkidle')
    page.wait_for_timeout(600)
    data = page.evaluate(SCRIPT)
    shot = rf'piano-pogo-game\.spark-verify\{name}-letters.png'
    page.screenshot(path=shot, full_page=False)
    data['shot'] = shot
    return data

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    results = {name: inspect(page, name) for name in URLS}

    page.goto(URLS['c-or-e'], wait_until='networkidle')
    page.wait_for_timeout(400)
    before = page.evaluate('''() => ({
      current: document.querySelector('.staff-note.is-current') && document.querySelector('.staff-note.is-current').getAttribute('data-index'),
      done: document.querySelectorAll('.staff-note.is-done').length
    })''')
    page.click('.piano-key[data-note="treble_c"]')
    page.wait_for_timeout(400)
    after_c = page.evaluate('''() => ({
      current: document.querySelector('.staff-note.is-current') && document.querySelector('.staff-note.is-current').getAttribute('data-index'),
      done: document.querySelectorAll('.staff-note.is-done').length,
      hints: [...document.querySelectorAll('.piano-key.is-hint')].map((el) => el.textContent.trim())
    })''')
    page.click('.piano-key[data-note="treble_e"]')
    page.wait_for_timeout(400)
    after_e = page.evaluate('''() => ({
      current: document.querySelector('.staff-note.is-current') && document.querySelector('.staff-note.is-current').getAttribute('data-index'),
      done: document.querySelectorAll('.staff-note.is-done').length
    })''')
    results['play'] = {'before': before, 'afterC': after_c, 'afterE': after_e}
    browser.close()

print(json.dumps(results, indent=2))
