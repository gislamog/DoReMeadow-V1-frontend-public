from playwright.sync_api import sync_playwright

p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel="chrome")
page = browser.new_page(viewport={"width": 1440, "height": 900})
page.add_init_script("history.scrollRestoration = 'manual';")

for name in ["learn", "games", "home", "settings"]:
    page.goto(f"http://127.0.0.1:8080/piano-pogo/{name}", wait_until="networkidle")
    page.evaluate("window.scrollTo(0,0)")
    page.wait_for_timeout(700)
    page.evaluate("window.scrollTo(0,0)")
    info = page.evaluate(
        """() => {
      const title = document.querySelector('.page-title');
      const lockup = document.querySelector('.page-title-lockup');
      const intro = document.querySelector('.learn-intro');
      const heading = document.querySelector('.learn-heading');
      const bar = document.querySelector('.topbar');
      const screen = document.querySelector('.app-screen');
      return {
        pad: getComputedStyle(screen).paddingTop,
        introMargin: intro && getComputedStyle(intro).marginTop,
        introAlign: intro && getComputedStyle(intro).alignItems,
        barBottom: Math.round(bar.getBoundingClientRect().bottom),
        introTop: intro && Math.round(intro.getBoundingClientRect().top),
        headingTop: heading && Math.round(heading.getBoundingClientRect().top),
        lockupTop: lockup && Math.round(lockup.getBoundingClientRect().top),
        titleTop: title && Math.round(title.getBoundingClientRect().top),
        titleFont: lockup && getComputedStyle(lockup).fontSize
      };
    }"""
    )
    print(name, info)
    page.screenshot(
        path=rf"piano-pogo-game\.spark-verify\title-gap-{name}.png",
        clip={"x": 0, "y": 0, "width": 900, "height": 280},
    )

browser.close()
p.stop()
