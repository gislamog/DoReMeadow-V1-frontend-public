from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    page.goto('http://127.0.0.1:8080/piano-pogo/learn/c-or-e', wait_until='networkidle')
    page.wait_for_selector('.hear-btn')
    page.wait_for_timeout(400)
    info = page.evaluate('''() => {
      const btn = document.querySelector('.hear-btn');
      const label = document.querySelector('[data-hear-label]');
      const icon = document.querySelector('.hear-icon');
      const br = btn.getBoundingClientRect();
      const lr = label.getBoundingClientRect();
      const ir = icon.getBoundingClientRect();
      const cs = getComputedStyle(btn);
      const ls = getComputedStyle(label);
      return {
        text: label.textContent,
        btnW: Math.round(br.width),
        btnH: Math.round(br.height),
        justify: cs.justifyContent,
        align: cs.alignItems,
        labelAlign: ls.textAlign,
        labelMinW: ls.minWidth,
        iconLeft: Math.round(ir.left - br.left),
        labelLeft: Math.round(lr.left - br.left),
        labelRight: Math.round(br.right - lr.right),
        contentLeft: Math.round(ir.left - br.left),
        contentRight: Math.round(br.right - lr.right),
        labelMidY: Math.round((lr.top + lr.bottom) / 2 - br.top),
        btnMidY: Math.round(br.height / 2)
      };
    }''')
    print(info)
    btn = page.locator('.hear-btn')
    box = btn.bounding_box()
    page.screenshot(
        path=r'piano-pogo-game\.spark-verify\hear-centered.png',
        clip={'x': box['x'] - 24, 'y': box['y'] - 24, 'width': box['width'] + 48, 'height': box['height'] + 48}
    )
    browser.close()
