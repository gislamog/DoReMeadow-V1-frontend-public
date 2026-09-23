from playwright.sync_api import sync_playwright

p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel="chrome")
page = browser.new_page(viewport={"width": 1440, "height": 900})
page.goto("http://127.0.0.1:8080/piano-pogo/learn", wait_until="networkidle")
page.wait_for_timeout(400)

info = page.evaluate(
    """() => {
  const nav = document.querySelector('.main-nav');
  const first = nav.querySelector('a');
  const last = nav.querySelectorAll('a')[nav.querySelectorAll('a').length - 1];
  const firstIcon = first.querySelector('.nav-icon');
  const lastLabel = last.querySelector('.nav-label');
  const coins = document.querySelector('.coins');
  const coinsIcon = document.querySelector('.coins-icon');
  const coinsLabel = coins.querySelector('.nav-label');
  const settings = document.querySelector('a.settings');
  const settingsIcon = document.querySelector('.settings-icon');
  const settingsLabel = settings.querySelector('.nav-label');
  const nr = nav.getBoundingClientRect();
  const cr = coins.getBoundingClientRect();
  const sr = settings.getBoundingClientRect();
  const cs = (el) => getComputedStyle(el);
  return {
    mainNavPad: cs(nav).padding,
    mainNavLinkPad: cs(first).padding,
    mainLeftToIcon: Math.round(firstIcon.getBoundingClientRect().left - nr.left),
    mainRightToLabel: Math.round(nr.right - lastLabel.getBoundingClientRect().right),
    coinsPad: cs(coins).padding,
    coinsLeftToIcon: Math.round(coinsIcon.getBoundingClientRect().left - cr.left),
    coinsRightToLabel: Math.round(cr.right - coinsLabel.getBoundingClientRect().right),
    settingsPad: cs(settings).padding,
    settingsLeftToIcon: Math.round(settingsIcon.getBoundingClientRect().left - sr.left),
    settingsRightToLabel: Math.round(sr.right - settingsLabel.getBoundingClientRect().right)
  };
}"""
)
print(info)
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\nav-pad-before.png",
    clip={"x": 700, "y": 0, "width": 740, "height": 130},
)
browser.close()
p.stop()
