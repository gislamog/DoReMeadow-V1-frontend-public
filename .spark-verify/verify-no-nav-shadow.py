from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.goto('http://127.0.0.1:8080/piano-pogo/learn', wait_until='networkidle')
    page.wait_for_timeout(300)
    print(page.evaluate('''() => {
      const m = getComputedStyle(document.querySelector('#nav-mount'));
      const after = getComputedStyle(document.querySelector('#nav-mount'), '::after');
      return { bg: m.backgroundImage, after: after.content, afterBg: after.backgroundImage };
    }'''))
    page.screenshot(path=r'piano-pogo-game\.spark-verify\nav-no-shadow.png', clip={'x': 0, 'y': 0, 'width': 1440, 'height': 200})
    browser.close()
