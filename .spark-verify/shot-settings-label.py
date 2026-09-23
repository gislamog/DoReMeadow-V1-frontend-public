from playwright.sync_api import sync_playwright

p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel="chrome")
page = browser.new_page(viewport={"width": 1440, "height": 900})

page.goto("http://127.0.0.1:8080/piano-pogo/learn", wait_until="networkidle")
page.wait_for_timeout(500)
info = page.evaluate(
    """() => {
  const btn = document.querySelector('a.settings');
  const label = btn && btn.querySelector('.nav-label');
  return {
    text: btn && btn.textContent.trim(),
    label: label && label.textContent,
    labelDisplay: label && getComputedStyle(label).display,
    href: btn && btn.getAttribute('href')
  };
}"""
)
print("LEARN", info)
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\settings-label-learn.png",
    clip={"x": 0, "y": 0, "width": 1440, "height": 130},
)

page.goto("http://127.0.0.1:8080/piano-pogo/settings", wait_until="networkidle")
page.wait_for_timeout(400)
print("SETTINGS", page.evaluate("() => document.querySelector('a.settings').textContent.trim()"))
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\settings-label-active.png",
    clip={"x": 0, "y": 0, "width": 1440, "height": 130},
)

page.set_viewport_size({"width": 1100, "height": 800})
page.goto("http://127.0.0.1:8080/piano-pogo/learn", wait_until="networkidle")
page.wait_for_timeout(400)
print("1100", page.evaluate("() => getComputedStyle(document.querySelector('a.settings .nav-label')).display"))
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\settings-label-1100.png",
    clip={"x": 0, "y": 0, "width": 1100, "height": 130},
)

page.set_viewport_size({"width": 390, "height": 844})
page.wait_for_timeout(300)
print("390", page.evaluate("() => getComputedStyle(document.querySelector('a.settings .nav-label')).display"))
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\settings-label-mobile.png",
    clip={"x": 0, "y": 0, "width": 390, "height": 120},
)

browser.close()
p.stop()
