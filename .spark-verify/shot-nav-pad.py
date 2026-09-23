from playwright.sync_api import sync_playwright

p = sync_playwright().start()
browser = p.chromium.launch(headless=True, channel="chrome")
page = browser.new_page(viewport={"width": 1440, "height": 900})
page.goto("http://127.0.0.1:8080/piano-pogo/learn", wait_until="networkidle")
page.wait_for_timeout(500)
info = page.evaluate(
    """() => {
  const nav = document.querySelector('.main-nav');
  const firstIcon = nav.querySelector('.nav-icon');
  const lastLabel = nav.querySelectorAll('.nav-label')[nav.querySelectorAll('a .nav-label').length - 1];
  const coins = document.querySelector('.coins');
  const coinsIcon = document.querySelector('.coins-icon');
  const coinsLabel = coins.querySelector('.nav-label');
  const settings = document.querySelector('a.settings');
  const settingsIcon = document.querySelector('.settings-icon');
  const settingsLabel = settings.querySelector('.nav-label');
  const nr = nav.getBoundingClientRect();
  const cr = coins.getBoundingClientRect();
  const sr = settings.getBoundingClientRect();
  return {
    mainNavPad: getComputedStyle(nav).padding,
    mainLeftToIcon: Math.round(firstIcon.getBoundingClientRect().left - nr.left),
    coinsPad: getComputedStyle(coins).padding,
    coinsLeftToIcon: Math.round(coinsIcon.getBoundingClientRect().left - cr.left),
    coinsRightToLabel: Math.round(cr.right - coinsLabel.getBoundingClientRect().right),
    settingsPad: getComputedStyle(settings).padding,
    settingsLeftToIcon: Math.round(settingsIcon.getBoundingClientRect().left - sr.left),
    settingsRightToLabel: Math.round(sr.right - settingsLabel.getBoundingClientRect().right)
  };
}"""
)
print(info)
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\nav-pad-after.png",
    clip={"x": 0, "y": 0, "width": 1440, "height": 130},
)
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\nav-pad-account.png",
    clip={"x": 980, "y": 0, "width": 460, "height": 130},
)

page.goto("http://127.0.0.1:8080/piano-pogo/settings", wait_until="networkidle")
page.wait_for_timeout(400)
page.screenshot(
    path=r"piano-pogo-game\.spark-verify\nav-pad-settings-page.png",
    clip={"x": 0, "y": 0, "width": 1440, "height": 130},
)

browser.close()
p.stop()
