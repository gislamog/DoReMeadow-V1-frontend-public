import json
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8080/piano-pogo/learn/find-c-e-g'
SHOT3 = r'piano-pogo-game\.spark-verify\find-c-e-g-s3.png'

INSPECT = '''() => {
  const keys = [...document.querySelectorAll('.piano-key')];
  const notes = [...document.querySelectorAll('.staff-note')];
  return {
    card: ((document.querySelector('[data-card-title]') || {}).textContent || '').trim(),
    steps: document.querySelectorAll('.lesson-step').length,
    letters: keys.map((el) => (el.textContent || '').trim()),
    hints: keys.filter((el) => el.classList.contains('is-hint')).map((el) => el.getAttribute('aria-label')),
    noteLetters: [...document.querySelectorAll('.staff-note-letter')].map((el) => (el.textContent || '').trim()),
    noteYs: notes.map((el) => {
      const t = el.getAttribute('transform') || '';
      const m = /translate\\(([\\d.-]+)\\s+([\\d.-]+)\\)/.exec(t);
      return m ? Number(Number(m[2]).toFixed(1)) : null;
    })
  };
}'''

PRESS = '''(note) => {
  const key = document.querySelector('.piano-key[data-note="' + note + '"]');
  if (!key) throw new Error('missing ' + note);
  key.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, isPrimary: true }));
  key.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, isPrimary: true }));
}'''

def play_seq(page, notes):
    for note in notes:
        page.evaluate(PRESS, note)
        page.wait_for_timeout(160)

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    failed = []
    page.on('requestfailed', lambda req: failed.append(req.url))
    seqs = []
    reports = []
    for run in range(2):
        page.goto(URL, wait_until='domcontentloaded')
        page.wait_for_selector('.piano-key[data-note="treble_c"]', timeout=8000)
        page.wait_for_timeout(250)
        start = page.evaluate(INSPECT)
        play_seq(page, ['treble_c', 'treble_e', 'treble_g', 'treble_c', 'treble_e', 'treble_g'])
        page.wait_for_timeout(800)
        play_seq(page, ['treble_c', 'treble_c', 'treble_e', 'treble_e', 'treble_g', 'treble_g'])
        page.wait_for_function('() => (document.querySelector("[data-card-title]") || {}).textContent.includes("or G")', timeout=5000)
        stage3 = page.evaluate(INSPECT)
        page.screenshot(path=SHOT3, full_page=False)
        reports.append({'start': start, 'stage3': stage3})
        seqs.append(stage3['noteYs'])
    browser.close()

print(json.dumps({
    'run1': reports[0],
    'run2Stage3': reports[1]['stage3'],
    'ysDifferAcrossReloads': seqs[0] != seqs[1],
    'notCegCycleRun1': not (len(seqs[0]) == 6 and seqs[0][:3] == seqs[0][3:]),
    'failed': failed[:8],
    'shot3': SHOT3
}, indent=2))
