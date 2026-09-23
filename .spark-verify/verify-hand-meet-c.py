from playwright.sync_api import sync_playwright

url = 'http://localhost:8080/piano-pogo/learn/meet-c'
out_full = r'piano-pogo-game\.spark-verify\hand-with-orange.png'
out_host = r'piano-pogo-game\.spark-verify\hand-tips.png'

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1100, 'height': 900})
    page.on('pageerror', lambda err: print('PAGEERROR', err))
    page.goto(url, wait_until='networkidle', timeout=30000)
    page.wait_for_timeout(1000)

    info = page.evaluate('''() => {
      const hand = document.querySelector('.piano-hand');
      const title = document.querySelector('[data-card-title]');
      return {
        title: title && title.textContent,
        hand: !!hand,
        hidden: hand ? hand.hidden : null,
        src: hand && hand.getAttribute('src'),
        display: hand && getComputedStyle(hand).display,
        natural: hand && [hand.naturalWidth, hand.naturalHeight, hand.complete],
        box: hand && (() => {
          const r = hand.getBoundingClientRect();
          return {x:r.x,y:r.y,w:r.width,h:r.height};
        })(),
        style: hand && {left:hand.style.left, top:hand.style.top, width:hand.style.width, height:hand.style.height}
      };
    }''')
    print('INFO', info)

    page.screenshot(path=out_full, full_page=False)
    host = page.query_selector('[data-piano-host]')
    if host:
        hb = host.bounding_box()
        if hb:
            page.screenshot(path=out_host, clip=hb)
            print('HOST', hb)
    browser.close()
print('done')
