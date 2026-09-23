import json
from playwright.sync_api import sync_playwright

def note_letters(page):
    return page.evaluate('''() => Array.from(document.querySelectorAll('.staff-note[data-note], .staff-note')).map(el => {
      return el.getAttribute('data-note') || el.getAttribute('data-letter') || el.textContent.trim();
    })''')

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page(viewport={'width': 1440, 'height': 900})
    failed = []
    page.on('requestfailed', lambda r: failed.append((r.url, r.failure)) if 'piano.js' in r.url or 'staff.js' in r.url else None)

    page.goto('http://127.0.0.1:8080/piano-pogo/learn', wait_until='networkidle')
    page.wait_for_timeout(400)
    fade = page.evaluate('''() => {
      const after = getComputedStyle(document.querySelector('#nav-mount'), '::after');
      return { bg: after.backgroundImage, height: after.height };
    }''')
    print('fade', fade)
    page.screenshot(path=r'piano-pogo-game\.spark-verify\nav-black-top.png', clip={'x': 0, 'y': 0, 'width': 1440, 'height': 220})
    page.evaluate('window.scrollTo(0, 280)')
    page.wait_for_timeout(200)
    page.screenshot(path=r'piano-pogo-game\.spark-verify\nav-black-scroll.png', clip={'x': 0, 'y': 0, 'width': 1440, 'height': 220})

    page.evaluate('window.scrollTo(0, 0)')
    page.wait_for_timeout(200)
    page.locator('.lesson-node[data-lesson="meet-c"]').click()
    page.wait_for_timeout(800)
    print('after click', page.url)
    lesson_nav = page.evaluate('''() => {
      const nav = document.querySelector('.main-nav');
      const brand = document.querySelector('#nav-mount .brand');
      const coins = document.querySelector('#nav-mount .coins');
      const settings = document.querySelector('#nav-mount .settings');
      const quit = document.querySelector('.lesson-quit');
      return {
        url: location.pathname,
        isLesson: nav && nav.classList.contains('is-lesson'),
        title: document.querySelector('[data-hud-title]') && document.querySelector('[data-hud-title]').textContent,
        steps: document.querySelectorAll('.lesson-step').length,
        links: nav ? nav.querySelectorAll('a[data-nav]').length : -1,
        brand: !!brand,
        coins: !!coins,
        settings: !!settings,
        quit: !!quit,
        keys: document.querySelectorAll('.piano-key').length,
        notes: document.querySelectorAll('.staff-note').length
      };
    }''')
    print('lesson', json.dumps(lesson_nav, indent=2))
    page.screenshot(path=r'piano-pogo-game\.spark-verify\lesson-shared-nav.png', clip={'x': 0, 'y': 0, 'width': 1440, 'height': 260})

    page.locator('#nav-mount .brand').click()
    page.wait_for_timeout(700)
    back = page.evaluate('''() => ({
      path: location.pathname,
      isLesson: document.querySelector('.main-nav').classList.contains('is-lesson'),
      learnLink: !!document.querySelector('.main-nav a[data-nav="learn"]')
    })''')
    print('back', back)

    seqs = []
    for i in range(4):
        page.goto('http://127.0.0.1:8080/piano-pogo/learn/c-or-e', wait_until='networkidle')
        page.wait_for_selector('.staff-note, .piano-key')
        page.wait_for_timeout(400)
        seqs.append(page.evaluate('''() => Array.from(document.querySelectorAll('.staff-note')).map(el => el.getAttribute('data-note') || '')'''))
    print('c-or-e seqs', seqs)
    print('randomized', len(set(tuple(s) for s in seqs)) > 1)

    page.goto('http://127.0.0.1:8080/piano-pogo/learn/meet-c', wait_until='networkidle')
    page.wait_for_timeout(400)
    meet = page.evaluate('''() => Array.from(document.querySelectorAll('.staff-note')).map(el => el.getAttribute('data-note') || '')''')
    print('meet-c', meet)
    print('failed assets', failed)
    browser.close()
