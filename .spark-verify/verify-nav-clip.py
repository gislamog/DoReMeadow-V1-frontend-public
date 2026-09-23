from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.goto('http://127.0.0.1:8080/piano-pogo/learn', wait_until='networkidle')
    page.wait_for_timeout(400)
    page.screenshot(path=r'piano-pogo-game\.spark-verify\nav-clip-top.png', clip={'x': 0, 'y': 0, 'width': 1440, 'height': 200})
    page.evaluate('window.scrollTo(0, 320)')
    page.wait_for_timeout(250)
    page.screenshot(path=r'piano-pogo-game\.spark-verify\nav-clip-scroll.png', clip={'x': 0, 'y': 0, 'width': 1440, 'height': 220})
    info = page.evaluate('''() => {
      const before = getComputedStyle(document.querySelector('#nav-mount'), '::before');
      const after = getComputedStyle(document.querySelector('#nav-mount'), '::after');
      const section = document.querySelector('.lesson-section');
      const sr = section.getBoundingClientRect();
      const mount = document.querySelector('#nav-mount').getBoundingClientRect();
      return {
        beforeImg: before.backgroundImage.slice(0, 40),
        beforeAttach: before.backgroundAttachment,
        afterH: after.height,
        mountBottom: Math.round(mount.bottom),
        sectionTop: Math.round(sr.top),
        underNav: sr.top < mount.bottom
      };
    }''')
    print(info)
    browser.close()
