from playwright.sync_api import sync_playwright

p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel="chrome")
page = browser.new_page(viewport={"width": 1440, "height": 900})

pages = ["learn", "games", "home", "songs", "store", "settings"]
for name in pages:
    page.goto(f"http://127.0.0.1:8080/piano-pogo/{name}", wait_until="networkidle")
    page.evaluate("window.scrollTo(0,0)")
    page.wait_for_timeout(500)
    page.evaluate("window.scrollTo(0,0)")
    info = page.evaluate(
        """() => {
      const nav = document.querySelector('#nav-mount');
      const bar = document.querySelector('.topbar');
      const brand = document.querySelector('.brand');
      const mainNav = document.querySelector('.main-nav');
      const settings = document.querySelector('a.settings');
      const title = document.querySelector('.page-title-lockup');
      const intro = document.querySelector('.learn-intro');
      const screen = document.querySelector('.app-screen');
      const nr = nav.getBoundingClientRect();
      const br = bar.getBoundingClientRect();
      const logo = brand.getBoundingClientRect();
      const mn = mainNav.getBoundingClientRect();
      const sr = settings.getBoundingClientRect();
      const tr = title ? title.getBoundingClientRect() : null;
      return {
        navBottom: Math.round(nr.bottom),
        barBottom: Math.round(br.bottom),
        logoBottom: Math.round(logo.bottom),
        mainNavBottom: Math.round(mn.bottom),
        settingsBottom: Math.round(sr.bottom),
        titleTop: tr ? Math.round(tr.top) : null,
        introTop: intro ? Math.round(intro.getBoundingClientRect().top) : null,
        introMargin: intro ? getComputedStyle(intro).marginTop : null,
        pad: getComputedStyle(screen).paddingTop,
        gapTitleToNav: tr ? Math.round(tr.top - Math.max(logo.bottom, mn.bottom, sr.bottom)) : null
      };
    }"""
    )
    print(name, info)
    page.screenshot(
        path=rf"piano-pogo-game\.spark-verify\offset-{name}.png",
        clip={"x": 0, "y": 0, "width": 900, "height": 280},
    )

browser.close()
p.stop()
