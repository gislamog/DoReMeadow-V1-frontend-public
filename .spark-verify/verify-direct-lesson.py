from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    page.goto('http://127.0.0.1:8080/piano-pogo/learn/c-or-e', wait_until='networkidle')
    page.wait_for_selector('.lesson-step')
    page.wait_for_timeout(400)
    print('direct', page.evaluate('''() => ({
      title: document.querySelector('[data-hud-title]').textContent,
      steps: document.querySelectorAll('.lesson-step').length,
      isLesson: document.querySelector('.main-nav').classList.contains('is-lesson'),
      links: document.querySelectorAll('.main-nav a[data-nav]').length,
      keys: document.querySelectorAll('.piano-key').length
    })'''))
    page.screenshot(path=r'piano-pogo-game\.spark-verify\lesson-12-steps.png', clip={'x': 0, 'y': 0, 'width': 1440, 'height': 240})
    page.locator('#nav-mount .brand').click()
    page.wait_for_timeout(800)
    print('home from lesson', page.evaluate('''() => ({
      path: location.pathname,
      learnLink: !!document.querySelector('.main-nav a[data-nav="learn"]'),
      isLesson: document.querySelector('.main-nav').classList.contains('is-lesson')
    })'''))
    browser.close()
