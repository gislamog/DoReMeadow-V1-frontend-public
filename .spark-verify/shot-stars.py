from playwright.sync_api import sync_playwright

p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel="chrome")
context = browser.new_context(viewport={"width": 1440, "height": 900})
context.add_init_script(
    """localStorage.setItem('piano-pogo-progress-v1', JSON.stringify({
      completed: ['meet-c', 'meet-e'],
      unlocked: []
    }));
    history.scrollRestoration = 'manual';"""
)
page = context.new_page()
page.goto("http://127.0.0.1:8080/piano-pogo/learn", wait_until="networkidle")
page.wait_for_timeout(900)
page.evaluate("window.scrollTo(0,0)")
box = page.evaluate(
    """() => {
      const star = document.querySelector('.node-stars .star');
      if (!star) return null;
      const before = getComputedStyle(star, '::before');
      return {
        count: document.querySelectorAll('.node-stars .star').length,
        scale: before.transform,
        size: getComputedStyle(star).width
      };
    }"""
)
print(box)
page.locator(".lesson-node.done").first.scroll_into_view_if_needed()
page.wait_for_timeout(200)
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\stars-border.png",
    clip={"x": 180, "y": 280, "width": 720, "height": 280},
)
browser.close()
p.stop()
