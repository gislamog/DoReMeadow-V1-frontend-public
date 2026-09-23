from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    page.goto('http://127.0.0.1:8080/piano-pogo/learn/place-c-e-g', wait_until='networkidle')
    page.wait_for_function('() => { const n = document.querySelector("[data-staff-nudge]"); return n && !n.hidden; }')
    page.wait_for_timeout(300)
    info = page.evaluate('''() => {
      const up = document.querySelector('[data-nudge-up]').getBoundingClientRect();
      const down = document.querySelector('[data-nudge-down]').getBoundingClientRect();
      const place = document.querySelector('[data-nudge-check]').getBoundingClientRect();
      return {
        order: Array.from(document.querySelectorAll('.nudge-btn')).map(b => b.getAttribute('data-nudge-up') != null ? 'up' : b.getAttribute('data-nudge-down') != null ? 'down' : 'place'),
        up: { w: Math.round(up.width), h: Math.round(up.height) },
        down: { w: Math.round(down.width), h: Math.round(down.height), y: Math.round(down.top) },
        place: { y: Math.round(place.top), w: Math.round(place.width), h: Math.round(place.height), text: document.querySelector('[data-nudge-check]').textContent.trim() },
        stacked: down.top > up.bottom - 1 && place.top > down.bottom - 1
      };
    }''')
    print(info)
    box = page.locator('.staff-row').bounding_box()
    page.screenshot(path=r'piano-pogo-game\.spark-verify\place-nudge.png', clip={'x': box['x'], 'y': box['y'], 'width': box['width'], 'height': box['height']})
    browser.close()
