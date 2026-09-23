from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b = p.chromium.launch(headless=True, channel='chrome')
    page = b.new_page()
    logs = []
    page.on('pageerror', lambda e: logs.append(str(e)))
    page.on('console', lambda m: logs.append(m.type + ': ' + m.text))
    page.goto('http://127.0.0.1:8080/piano-pogo/learn/c-e-or-g', wait_until='networkidle')
    page.wait_for_timeout(800)
    print('URL', page.url)
    print('TITLE', page.title())
    print('HTML TITLE', page.evaluate('() => (document.querySelector("[data-hud-title]") || {}).textContent'))
    print('LOGS')
    for x in logs:
        print(x)
    b.close()
