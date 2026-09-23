from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.goto('http://127.0.0.1:8080/piano-pogo/learn', wait_until='networkidle')
    page.wait_for_timeout(400)
    info = page.evaluate('''() => {
      const mount = document.querySelector('#nav-mount');
      const after = getComputedStyle(mount, '::after');
      const bg = getComputedStyle(mount).backgroundImage;
      return {
        bg,
        afterContent: after.content,
        afterTop: after.top,
        afterHeight: after.height,
        afterBg: after.backgroundImage,
        mountH: Math.round(mount.getBoundingClientRect().height)
      };
    }''')
    print(info)
    page.screenshot(path=r'piano-pogo-game\.spark-verify\nav-no-top-wash.png', clip={'x': 0, 'y': 0, 'width': 1440, 'height': 220})
    page.evaluate('window.scrollTo(0, 280)')
    page.wait_for_timeout(200)
    page.screenshot(path=r'piano-pogo-game\.spark-verify\nav-under-fade-scroll.png', clip={'x': 0, 'y': 0, 'width': 1440, 'height': 220})
    browser.close()
