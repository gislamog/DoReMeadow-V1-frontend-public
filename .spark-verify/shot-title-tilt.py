from playwright.sync_api import sync_playwright

p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel="chrome")
page = browser.new_page(viewport={"width": 1440, "height": 900})

shots = []
for name, url in [
    ("learn", "http://127.0.0.1:8080/piano-pogo/learn"),
    ("games", "http://127.0.0.1:8080/piano-pogo/games"),
    ("home", "http://127.0.0.1:8080/piano-pogo/home"),
    ("settings", "http://127.0.0.1:8080/piano-pogo/settings"),
]:
    page.goto(url, wait_until="networkidle")
    page.evaluate("window.scrollTo(0,0)")
    page.wait_for_timeout(700)
    page.evaluate("window.scrollTo(0,0)")
    info = page.evaluate(
        """() => {
      const el = document.querySelector('.page-title-lockup');
      return el ? getComputedStyle(el).transform : null;
    }"""
    )
    print(name, info)
    out = rf"piano-pogo-game\.spark-verify\title-tilt-{name}.png"
    page.screenshot(path=out, clip={"x": 0, "y": 0, "width": 900, "height": 280})
    shots.append(out)

browser.close()
p.stop()
print("done", shots)
