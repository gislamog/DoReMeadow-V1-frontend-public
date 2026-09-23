from playwright.sync_api import sync_playwright

def dump(page, label):
    staff = page.locator('[data-staff-host]').inner_html() if page.locator('[data-staff-host]').count() else 'NO HOST'
    piano = page.locator('[data-piano-host]').inner_html() if page.locator('[data-piano-host]').count() else 'NO HOST'
    print(label, 'url=', page.url)
    print('  staff', 'empty' if not str(staff).strip() else ('len=' + str(len(staff))))
    print('  piano', 'empty' if not str(piano).strip() else ('len=' + str(len(piano))))
    if isinstance(staff, str) and staff.strip():
        print('  staff start', staff[:120].replace('\n', ' '))
    if isinstance(piano, str) and piano.strip():
        print('  piano start', piano[:120].replace('\n', ' '))


logs = []
errors = []

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel='chrome')
    page = browser.new_page()
    page.on('console', lambda msg: logs.append(msg.type + ': ' + msg.text))
    page.on('pageerror', lambda err: errors.append(str(err)))

    page.goto('http://127.0.0.1:8766/piano-pogo/learn.html', wait_until='networkidle')
    page.click('[data-lesson="meet-c"]')
    page.wait_for_timeout(1500)
    dump(page, '8766 click Meet C')

    page.goto('http://127.0.0.1:8766/piano-pogo/learn/meet-c', wait_until='networkidle')
    page.wait_for_timeout(800)
    dump(page, '8766 direct meet-c')

    page.goto('http://127.0.0.1:8765/piano-pogo/learn.html', wait_until='networkidle')
    page.click('[data-lesson="meet-c"]')
    page.wait_for_timeout(1500)
    dump(page, '8765 click Meet C')

    print('CONSOLE', logs)
    print('PAGEERROR', errors)
    browser.close()
