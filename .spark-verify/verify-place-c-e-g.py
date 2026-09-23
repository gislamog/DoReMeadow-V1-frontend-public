import json
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8080/piano-pogo/learn/place-c-e-g'
MEET = 'http://127.0.0.1:8080/piano-pogo/learn/meet-c'
SHOT = r'piano-pogo-game\.spark-verify\place-c-e-g.png'
SHOT2 = r'piano-pogo-game\.spark-verify\place-c-e-g-e.png'

YS = {'C': 224.0, 'E': 189.8, 'G': 155.6}

INSPECT = '''() => {
  const note = document.querySelector('.staff-note');
  const t = note ? note.getAttribute('transform') || '' : '';
  const m = /translate\\(([\\d.-]+)\\s+([\\d.-]+)\\)/.exec(t);
  const glyph = note && note.querySelector('.staff-note-glyph');
  return {
    title: ((document.querySelector('[data-hud-title]') || {}).textContent || '').trim(),
    card: ((document.querySelector('[data-card-title]') || {}).textContent || '').trim(),
    hear: ((document.querySelector('[data-hear-label]') || {}).textContent || '').trim(),
    steps: document.querySelectorAll('.lesson-step').length,
    nudgeHidden: document.querySelector('[data-staff-nudge]').hidden,
    upDisabled: document.querySelector('[data-nudge-up]').disabled,
    downDisabled: document.querySelector('[data-nudge-down]').disabled,
    letters: [...document.querySelectorAll('.piano-key')].map((el) => (el.textContent || '').trim()).join(''),
    noteLetters: document.querySelectorAll('.staff-note-letter').length,
    y: m ? Number(Number(m[2]).toFixed(1)) : null,
    filter: glyph ? getComputedStyle(glyph).filter : null,
    current: !!(note && note.classList.contains('is-current'))
  };
}'''

def inspect(page):
    return page.evaluate(INSPECT)

def click(page, sel):
    page.click(sel)
    page.wait_for_timeout(180)

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    page.goto(MEET, wait_until='domcontentloaded')
    page.wait_for_selector('.piano-key')
    meet_nudge = page.evaluate('() => document.querySelector("[data-staff-nudge]").hidden')

    page.goto(URL, wait_until='domcontentloaded')
    page.wait_for_function('() => document.querySelector("[data-staff-nudge]") && !document.querySelector("[data-staff-nudge]").hidden')
    page.wait_for_timeout(300)
    start = inspect(page)
    page.screenshot(path=SHOT, full_page=False)

    click(page, '[data-nudge-up]')
    after_e = inspect(page)
    page.screenshot(path=SHOT2, full_page=False)
    click(page, '[data-nudge-up]')
    after_g = inspect(page)
    click(page, '[data-nudge-down]')
    click(page, '[data-nudge-down]')
    back_c = inspect(page)

    hear0 = back_c['hear'].replace('Hear ', '').strip()
    if hear0 == 'C':
        click(page, '[data-nudge-up]')
        click(page, '[data-nudge-check]')
        click(page, '[data-nudge-down]')
    else:
        click(page, '[data-nudge-check]')
    wrong_stayed = inspect(page)

    placed = []
    for _ in range(6):
        info = inspect(page)
        letter = info['hear'].replace('Hear ', '').strip()
        placed.append(letter)
        ups = {'C': 0, 'E': 1, 'G': 2}.get(letter, 0)
        # reset toward C if needed
        for __ in range(2):
            if inspect(page)['downDisabled']:
                break
            click(page, '[data-nudge-down]')
        for __ in range(ups):
            click(page, '[data-nudge-up]')
        click(page, '[data-nudge-check]')
        page.wait_for_timeout(600)

    done = page.evaluate('''() => ({
      complete: !document.querySelector("[data-complete-card]").hidden,
      message: ((document.querySelector("[data-complete-message]") || {}).textContent || "").trim()
    })''')
    browser.close()

cycle = len(placed) == 6 and placed[:3] == placed[3:]
print(json.dumps({
    'errors': errors,
    'meetNudgeHidden': meet_nudge,
    'start': start,
    'afterE': {'y': after_e['y'], 'card': after_e['card']},
    'afterG': {'y': after_g['y'], 'upDisabled': after_g['upDisabled']},
    'backC': {'y': back_c['y'], 'downDisabled': back_c['downDisabled']},
    'wrongStayed': {'card': wrong_stayed['card'], 'hear': wrong_stayed['hear']},
    'placed': placed,
    'notCegCycle': not cycle,
    'done': done
}, indent=2))
