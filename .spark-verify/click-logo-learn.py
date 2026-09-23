from playwright.sync_api import sync_playwright

p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel="chrome")
page = browser.new_page(viewport={"width": 1440, "height": 900})
page.add_init_script("history.scrollRestoration = 'manual';")

results = {}
for start in ["games", "home", "settings"]:
    page.goto(f"http://127.0.0.1:8080/piano-pogo/{start}", wait_until="networkidle")
    page.wait_for_timeout(400)
    href = page.evaluate("() => document.querySelector('a.brand').getAttribute('href')")
    page.locator("a.brand").click()
    page.wait_for_timeout(900)
    results[start] = {
        "href": href,
        "after": page.url,
        "title": page.title(),
        "active": page.evaluate("() => document.querySelector('#nav-mount').getAttribute('data-active')"),
    }

print(results)
browser.close()
p.stop()
