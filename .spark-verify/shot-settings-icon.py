from playwright.sync_api import sync_playwright

p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel="chrome")
page = browser.new_page(viewport={"width": 1440, "height": 900})

page.goto("http://127.0.0.1:8080/piano-pogo/learn", wait_until="networkidle")
page.wait_for_timeout(600)
info = page.evaluate(
    """() => {
  const img = document.querySelector('.settings-icon img');
  const svg = document.querySelector('.settings-icon svg');
  return {
    hasImg: !!img,
    src: img && img.getAttribute('src'),
    natural: img && [img.naturalWidth, img.naturalHeight],
    display: img && getComputedStyle(img).display,
    size: img && getComputedStyle(document.querySelector('.settings-icon')).width,
    hasSvg: !!svg
  };
}"""
)
print("LEARN", info)
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\settings-icon-learn.png",
    clip={"x": 1180, "y": 0, "width": 260, "height": 120},
)
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\settings-icon-nav.png",
    clip={"x": 0, "y": 0, "width": 1440, "height": 130},
)

page.goto("http://127.0.0.1:8080/piano-pogo/settings", wait_until="networkidle")
page.wait_for_timeout(400)
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\settings-icon-settings.png",
    clip={"x": 0, "y": 0, "width": 1440, "height": 130},
)

page.goto("http://127.0.0.1:8080/piano-pogo/lesson", wait_until="networkidle")
page.wait_for_timeout(500)
lesson = page.evaluate(
    """() => {
  const img = document.querySelector('.lesson-settings img');
  return {
    src: img && img.getAttribute('src'),
    natural: img && [img.naturalWidth, img.naturalHeight]
  };
}"""
)
print("LESSON", lesson)
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\settings-icon-lesson.png",
    clip={"x": 0, "y": 0, "width": 1440, "height": 140},
)

page.set_viewport_size({"width": 390, "height": 844})
page.goto("http://127.0.0.1:8080/piano-pogo/learn", wait_until="networkidle")
page.wait_for_timeout(400)
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\settings-icon-mobile.png",
    clip={"x": 0, "y": 0, "width": 390, "height": 120},
)

browser.close()
p.stop()
