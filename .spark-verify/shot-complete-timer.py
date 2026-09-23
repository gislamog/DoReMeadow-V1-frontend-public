from playwright.sync_api import sync_playwright

p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel="chrome")
page = browser.new_page(viewport={"width": 1440, "height": 900})
page.goto("http://127.0.0.1:8080/piano-pogo/learn/meet-c", wait_until="networkidle")
page.wait_for_timeout(700)
page.evaluate(
    """() => {
      const play = document.querySelector('[data-play-card]');
      const complete = document.querySelector('[data-complete-card]');
      const timer = document.querySelector('[data-complete-timer]');
      if (play) { play.hidden = true; play.setAttribute('aria-hidden', 'true'); }
      if (complete) { complete.hidden = false; complete.removeAttribute('aria-hidden'); }
      if (timer) {
        timer.style.setProperty('--complete-hold', '2200ms');
        timer.classList.remove('is-running');
        void timer.offsetWidth;
        timer.classList.add('is-running');
      }
    }"""
)
page.wait_for_timeout(180)
info0 = page.evaluate(
    """() => {
      const fill = document.querySelector('.complete-timer-fill');
      return fill && getComputedStyle(fill).strokeDashoffset;
    }"""
)
print("start offset", info0)
page.screenshot(path=r"piano-pogo-game\.spark-verify\complete-timer-start.png")
page.wait_for_timeout(1100)
info1 = page.evaluate(
    """() => {
      const fill = document.querySelector('.complete-timer-fill');
      const cs = getComputedStyle(fill);
      return { offset: cs.strokeDashoffset, running: document.querySelector('.complete-timer').classList.contains('is-running') };
    }"""
)
print("mid", info1)
page.screenshot(path=r"piano-pogo-game\.spark-verify\complete-timer-mid.png")
browser.close()
p.stop()
