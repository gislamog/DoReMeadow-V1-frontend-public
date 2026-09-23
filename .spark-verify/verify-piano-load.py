from playwright.sync_api import sync_playwright

fails = []
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    page.on('response', lambda r: fails.append((r.status, r.url)) if (r.url.endswith('piano.js?v=4') or 'piano.js' in r.url) and (r.status != 200) else None)
    page.on('requestfailed', lambda r: fails.append(('failed', r.url, r.failure)) if 'piano.js' in r.url else None)
    page.goto('http://127.0.0.1:8080/piano-pogo/learn/meet-c', wait_until='networkidle')
    page.wait_for_timeout(500)
    info = page.evaluate('''() => ({
      keys: document.querySelectorAll('.piano-key').length,
      notes: document.querySelectorAll('.staff-note').length,
      staff: !!document.querySelector('.staff-panel svg, .staff-host svg, [data-staff-host] svg')
    })''')
    print('lesson', info)
    print('fails', fails)
    page.screenshot(path=r'piano-pogo-game\.spark-verify\meet-c-after-gateway.png')
    browser.close()
