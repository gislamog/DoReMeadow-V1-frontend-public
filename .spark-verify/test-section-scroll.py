from playwright.sync_api import sync_playwright

p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel="chrome")
context = browser.new_context(viewport={"width": 1440, "height": 900})
context.add_init_script("history.scrollRestoration = 'manual';")
page = context.new_page()

page.goto("http://127.0.0.1:8080/piano-pogo/learn", wait_until="networkidle")
page.evaluate("window.localStorage.removeItem('piano-pogo-progress-v1')")
page.reload(wait_until="networkidle")
page.wait_for_timeout(1800)

s1 = page.evaluate(
    """() => {
      const sections = document.querySelectorAll('.lesson-section');
      const current = document.querySelector('.lesson-node.current');
      const section = current && current.closest('.lesson-section');
      return {
        scrollY: Math.round(window.scrollY),
        titleTop: Math.round(document.querySelector('.page-title').getBoundingClientRect().top),
        currentLabel: current && current.querySelector('.node-label').textContent.trim(),
        sectionIndex: section ? Array.prototype.indexOf.call(sections, section) : -1,
        sectionTitle: section && section.querySelector('h2').textContent.trim()
      };
    }"""
)
print("SECTION1", s1)
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\noscroll-s1.png",
    clip={"x": 0, "y": 0, "width": 1440, "height": 280},
)

ids = page.evaluate(
    """() => {
      const sections = document.querySelectorAll('.lesson-section');
      function idsIn(i) {
        return Array.prototype.map.call(sections[i].querySelectorAll('.lesson-node'), function (n) {
          return n.getAttribute('data-lesson');
        }).filter(Boolean);
      }
      return { s1: idsIn(0), s2: idsIn(1), s3: idsIn(2) };
    }"""
)
print("IDS", ids)

page.evaluate(
    """(payload) => {
      const completed = payload.s1.concat(payload.s2);
      localStorage.setItem('piano-pogo-progress-v1', JSON.stringify({ completed: completed, unlocked: [] }));
    }""",
    ids,
)
page.goto("http://127.0.0.1:8080/piano-pogo/learn", wait_until="networkidle")
page.wait_for_timeout(1800)

s3 = page.evaluate(
    """() => {
      const sections = document.querySelectorAll('.lesson-section');
      const current = document.querySelector('.lesson-node.current');
      const section = current && current.closest('.lesson-section');
      const h2 = section && section.querySelector('h2').getBoundingClientRect();
      return {
        scrollY: Math.round(window.scrollY),
        titleTop: Math.round(document.querySelector('.page-title').getBoundingClientRect().top),
        currentLabel: current && current.querySelector('.node-label').textContent.trim(),
        sectionIndex: section ? Array.prototype.indexOf.call(sections, section) : -1,
        sectionTitle: section && section.querySelector('h2').textContent.trim(),
        sectionTop: h2 ? Math.round(h2.top) : null
      };
    }"""
)
print("SECTION3", s3)
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\noscroll-s3.png",
    clip={"x": 0, "y": 0, "width": 1440, "height": 280},
)

# section 2 current should also not scroll
page.evaluate(
    """(payload) => {
      localStorage.setItem('piano-pogo-progress-v1', JSON.stringify({ completed: payload.s1, unlocked: [] }));
    }""",
    ids,
)
page.goto("http://127.0.0.1:8080/piano-pogo/learn", wait_until="networkidle")
page.wait_for_timeout(1800)
s2 = page.evaluate(
    """() => {
      const sections = document.querySelectorAll('.lesson-section');
      const current = document.querySelector('.lesson-node.current');
      const section = current && current.closest('.lesson-section');
      return {
        scrollY: Math.round(window.scrollY),
        titleTop: Math.round(document.querySelector('.page-title').getBoundingClientRect().top),
        currentLabel: current && current.querySelector('.node-label').textContent.trim(),
        sectionIndex: section ? Array.prototype.indexOf.call(sections, section) : -1,
        sectionTitle: section && section.querySelector('h2').textContent.trim()
      };
    }"""
)
print("SECTION2", s2)
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\noscroll-s2.png",
    clip={"x": 0, "y": 0, "width": 1440, "height": 280},
)

browser.close()
p.stop()
