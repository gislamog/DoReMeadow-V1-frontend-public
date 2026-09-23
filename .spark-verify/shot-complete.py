from playwright.sync_api import sync_playwright

p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel="chrome")
page = browser.new_page(viewport={"width": 1440, "height": 900})
page.goto("http://127.0.0.1:8080/piano-pogo/learn/meet-c", wait_until="networkidle")
page.wait_for_timeout(800)
info = page.evaluate(
    """() => {
      const play = document.querySelector('[data-play-card]');
      const complete = document.querySelector('[data-complete-card]');
      if (play) {
        play.hidden = true;
        play.setAttribute('aria-hidden', 'true');
      }
      if (complete) {
        complete.hidden = false;
        complete.removeAttribute('aria-hidden');
      }
      const text = complete ? complete.innerText : '';
      return {
        hasAgain: /play again/i.test(text),
        hasNext: /next lesson/i.test(text),
        hasBack: /back to learn/i.test(text),
        againEl: !!document.querySelector('[data-again], .btn-again'),
        nextEl: !!document.querySelector('[data-next], .btn-next'),
        backEl: !!document.querySelector('.complete-back'),
        snippet: text.slice(0, 240)
      };
    }"""
)
print(info)
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\lesson-complete.png"
)
browser.close()
p.stop()
