from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.goto('http://127.0.0.1:8080/piano-pogo/learn', wait_until='networkidle')
    page.wait_for_timeout(400)
    print(page.evaluate('''() => {
      const s = getComputedStyle(document.querySelector('.learn-page .lesson-section'));
      const n = getComputedStyle(document.querySelector('.learn-page .node-circle'));
      return { section: s.boxShadow, node: n.boxShadow };
    }'''))
    page.locator('.lesson-section').first.scroll_into_view_if_needed()
    page.wait_for_timeout(200)
    box = page.locator('.lesson-section').first.bounding_box()
    page.screenshot(path=r'piano-pogo-game\.spark-verify\section-shadows.png', clip={'x': max(0, box['x']-24), 'y': max(0, box['y']-24), 'width': min(1400, box['width']+48), 'height': min(420, box['height']+48)})
    browser.close()
