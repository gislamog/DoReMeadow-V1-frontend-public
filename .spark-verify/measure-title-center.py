from playwright.sync_api import sync_playwright

def measure(page):
    return page.evaluate('''() => {
      const vw = window.innerWidth;
      const title = document.querySelector('[data-hud-title]').getBoundingClientRect();
      const card = document.querySelector('[data-card-title]').getBoundingClientRect();
      const logo = document.querySelector('.brand-logo').getBoundingClientRect();
      const steps = document.querySelector('.lesson-steps').getBoundingClientRect();
      const mid = (r) => r.left + r.width / 2;
      return {
        vw,
        viewCenter: Math.round(vw / 2 * 10) / 10,
        title: document.querySelector('[data-hud-title]').textContent,
        titleCenter: Math.round(mid(title) * 10) / 10,
        cardCenter: Math.round(mid(card) * 10) / 10,
        stepsCenter: Math.round(mid(steps) * 10) / 10,
        titleOff: Math.round((mid(title) - vw / 2) * 10) / 10,
        cardOff: Math.round((mid(card) - vw / 2) * 10) / 10,
        logo: { x: Math.round(logo.left * 10) / 10, y: Math.round(logo.top * 10) / 10 }
      };
    }''')

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    for name, url, w in [
        ('meet-c', 'http://127.0.0.1:8080/piano-pogo/learn/meet-c', 1440),
        ('c-or-e', 'http://127.0.0.1:8080/piano-pogo/learn/c-or-e', 1440),
        ('place', 'http://127.0.0.1:8080/piano-pogo/learn/place-c-e-g', 1440),
        ('meet-narrow', 'http://127.0.0.1:8080/piano-pogo/learn/meet-c', 1100),
    ]:
        page = browser.new_page(viewport={'width': w, 'height': 900})
        page.goto(url, wait_until='networkidle')
        page.wait_for_selector('[data-hud-title]')
        page.wait_for_timeout(350)
        print(name, measure(page))
        page.close()
    browser.close()
