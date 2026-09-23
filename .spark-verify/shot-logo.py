from playwright.sync_api import sync_playwright

p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel="chrome")
page = browser.new_page(viewport={"width": 1440, "height": 900})
page.goto("http://127.0.0.1:8080/piano-pogo/learn", wait_until="networkidle")
page.evaluate("window.scrollTo(0,0)")
page.wait_for_timeout(900)
page.evaluate("window.scrollTo(0,0)")
box = page.evaluate(
    """() => {
  const cloud = document.querySelector('.brand-cloud');
  const logo = document.querySelector('.brand-logo');
  const brand = document.querySelector('.brand');
  const cs = getComputedStyle(logo);
  const ccs = cloud ? getComputedStyle(cloud) : null;
  const br = brand.getBoundingClientRect();
  const lr = logo.getBoundingClientRect();
  const css = document.querySelector('link[href*="app.css"]');
  return {
    cloudDisplay: ccs && ccs.display,
    logoH: cs.height,
    logoBox: {w: Math.round(lr.width), h: Math.round(lr.height)},
    brandBox: {w: Math.round(br.width), h: Math.round(br.height)},
    cssHref: css && css.getAttribute('href')
  };
}"""
)
print("DESKTOP", box)
out = r"piano-pogo-game\.spark-verify\nav-logo.png"
page.screenshot(path=out, clip={"x": 0, "y": 0, "width": 1440, "height": 140})
print("SHOT", out)

page.set_viewport_size({"width": 390, "height": 844})
page.wait_for_timeout(400)
out2 = r"piano-pogo-game\.spark-verify\nav-logo-mobile.png"
page.screenshot(path=out2, clip={"x": 0, "y": 0, "width": 390, "height": 140})
print("SHOT2", out2)

page.set_viewport_size({"width": 1440, "height": 900})
page.goto("http://127.0.0.1:8080/piano-pogo/games", wait_until="networkidle")
page.wait_for_timeout(400)
g = page.evaluate(
    """() => {
  const cloud = document.querySelector('.brand-cloud');
  const logo = document.querySelector('.brand-logo');
  return {
    cloudDisplay: cloud && getComputedStyle(cloud).display,
    logoH: getComputedStyle(logo).height
  };
}"""
)
print("GAMES", g)
out3 = r"piano-pogo-game\.spark-verify\nav-logo-games.png"
page.screenshot(path=out3, clip={"x": 0, "y": 0, "width": 1440, "height": 140})
print("SHOT3", out3)

page.goto("http://127.0.0.1:8080/piano-pogo/home", wait_until="networkidle")
page.wait_for_timeout(400)
out4 = r"piano-pogo-game\.spark-verify\nav-logo-home.png"
page.screenshot(path=out4, clip={"x": 0, "y": 0, "width": 1440, "height": 140})
print("SHOT4", out4)

browser.close()
p.stop()
