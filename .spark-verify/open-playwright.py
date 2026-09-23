import sys
from playwright.sync_api import sync_playwright

logs = []

def on_console(msg):
    line = msg.type + ': ' + msg.text
    logs.append(line)
    print('CONSOLE', line, flush=True)

def on_error(err):
    print('PAGEERROR', err, flush=True)

print('Launching Chrome...', flush=True)
p = sync_playwright().start()
browser = p.chromium.launch(headless=False, channel='chrome', args=['--start-maximized'], timeout=20000)
context = browser.new_context(viewport=None)
page = context.new_page()
page.on('console', on_console)
page.on('pageerror', on_error)

page.goto('http://127.0.0.1:8766/piano-pogo/learn/meet-c', wait_until='domcontentloaded')
page.wait_for_timeout(1200)

info = page.evaluate('''() => {
  const staff = document.querySelector('[data-staff-host]');
  const piano = document.querySelector('[data-piano-host]');
  return {
    title: document.title,
    url: location.href,
    hud: document.querySelector('[data-hud-title]') && document.querySelector('[data-hud-title]').textContent,
    staffHtml: staff ? staff.innerHTML.length : null,
    pianoHtml: piano ? piano.innerHTML.length : null,
    staffKids: staff ? staff.childElementCount : null,
    pianoKids: piano ? piano.childElementCount : null,
    cardPad: document.querySelector('.lesson-main') && getComputedStyle(document.querySelector('.lesson-main')).paddingBottom
  };
}''')
print('INFO', info, flush=True)
out = r'piano-pogo-game\.spark-verify\playwright-now.png'
page.screenshot(path=out, full_page=False)
print('SHOT', out, flush=True)

print('Browser staying open. Interact if you want.', flush=True)
page.wait_for_timeout(30 * 60 * 1000)
