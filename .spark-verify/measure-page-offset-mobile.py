from playwright.sync_api import sync_playwright

p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel="chrome")
page = browser.new_page(viewport={"width": 390, "height": 844})

for name in ["learn", "games", "home", "settings"]:
    page.goto(f"http://127.0.0.1:8080/piano-pogo/{name}", wait_until="networkidle")
    page.evaluate("window.scrollTo(0,0)")
    page.wait_for_timeout(500)
    page.evaluate("window.scrollTo(0,0)")
    info = page.evaluate(
        """() => {
      const logo = document.querySelector('.brand').getBoundingClientRect();
      const title = document.querySelector('.page-title-lockup').getBoundingClientRect();
      const intro = document.querySelector('.learn-intro').getBoundingClientRect();
      const screen = document.querySelector('.app-screen');
      return {
        logoBottom: Math.round(logo.bottom),
        introTop: Math.round(intro.top),
        titleTop: Math.round(title.top),
        pad: getComputedStyle(screen).paddingTop
      };
    }"""
    )
    print(name, info)
    page.screenshot(
        path=rf"piano-pogo-game\.spark-verify\offset-m-{name}.png",
        clip={"x": 0, "y": 0, "width": 390, "height": 280},
    )

browser.close()
p.stop()
