from playwright.sync_api import sync_playwright

p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel="chrome")
page = browser.new_page(viewport={"width": 1440, "height": 900})
page.goto("http://127.0.0.1:8080/piano-pogo/learn", wait_until="networkidle")
page.locator("a.settings").click()
page.wait_for_timeout(800)
print("URL", page.url)
print(
    "BG",
    page.evaluate("() => getComputedStyle(document.querySelector('a.settings')).backgroundColor"),
)
print(
    "ACTIVE",
    page.evaluate("() => document.querySelector('#nav-mount').getAttribute('data-active')"),
)
browser.close()
p.stop()
