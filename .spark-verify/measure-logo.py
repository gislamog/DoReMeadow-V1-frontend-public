from playwright.sync_api import sync_playwright

def measure(page):
    return page.evaluate('''() => {
      const brand = document.querySelector('.brand');
      const logo = document.querySelector('.brand-logo');
      const bar = document.querySelector('.topbar');
      const mount = document.querySelector('#nav-mount');
      const nav = document.querySelector('.main-nav');
      const coins = document.querySelector('.account-nav');
      const br = brand.getBoundingClientRect();
      const lr = logo.getBoundingClientRect();
      const barR = bar.getBoundingClientRect();
      const navR = nav.getBoundingClientRect();
      const coinsR = coins.getBoundingClientRect();
      const mountR = mount.getBoundingClientRect();
      const cs = getComputedStyle(bar);
      const ms = getComputedStyle(mount);
      return {
        brand: {x: Math.round(br.left*10)/10, y: Math.round(br.top*10)/10, w: Math.round(br.width), h: Math.round(br.height)},
        logo: {x: Math.round(lr.left*10)/10, y: Math.round(lr.top*10)/10, w: Math.round(lr.width), h: Math.round(lr.height)},
        bar: {y: Math.round(barR.top), h: Math.round(barR.height), align: cs.alignItems, pad: cs.padding},
        mount: {h: Math.round(mountR.height), pad: ms.padding},
        nav: {y: Math.round(navR.top), h: Math.round(navR.height), w: Math.round(navR.width)},
        coins: {x: Math.round(coinsR.left), y: Math.round(coinsR.top), h: Math.round(coinsR.height)}
      };
    }''')

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.goto('http://127.0.0.1:8080/piano-pogo/learn', wait_until='networkidle')
    page.wait_for_timeout(300)
    learn = measure(page)
    page.goto('http://127.0.0.1:8080/piano-pogo/learn/meet-c', wait_until='networkidle')
    page.wait_for_selector('.brand-logo')
    page.wait_for_timeout(400)
    lesson = measure(page)
    print('LEARN', learn)
    print('LESSON', lesson)
    print('logo dx', round(lesson['logo']['x'] - learn['logo']['x'], 1), 'dy', round(lesson['logo']['y'] - learn['logo']['y'], 1))
    print('brand dx', round(lesson['brand']['x'] - learn['brand']['x'], 1), 'dy', round(lesson['brand']['y'] - learn['brand']['y'], 1))
    browser.close()
