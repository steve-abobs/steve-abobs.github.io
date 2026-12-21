"""Дымовая проверка резюме на сервере scripts/serve.py. Требуется Playwright."""
from shutil import which

from playwright.sync_api import sync_playwright

SIZES = [(360, 800), (390, 844), (768, 1024), (1366, 768), (1920, 1080)]
TABS = ["projects", "work", "education", "skills", "courses", "about"]


def check_tab(page, name):
    page.wait_for_function("""name => {
        const tab = document.querySelector('[aria-selected="true"]');
        const open = document.querySelectorAll('[role=tabpanel]:not([hidden])');
        return tab?.getAttribute('aria-controls') === name && tab.tabIndex === 0 &&
          open.length === 1 && open[0].id === name && !open[0].inert &&
          !document.querySelector('.opening, .optics') &&
          !document.querySelector('.panels').style.height;
    }""", arg=name)
    assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
    assert page.locator('[role=tabpanel][hidden][inert][aria-hidden=true]').count() == 5


def check_page(browser, width, height, reduce=False):
    page = browser.new_page(viewport={"width": width, "height": height},
                            has_touch=width <= 768, is_mobile=width <= 768,
                            reduced_motion="reduce" if reduce else "no-preference")
    page.set_default_timeout(5000)
    errors = []
    page.on("pageerror", lambda error: errors.append(error.name))
    page.on("console", lambda message: errors.append("console") if message.type == "error" else None)
    page.goto("http://127.0.0.1:8000/")
    page.wait_for_selector("#resume.ready")
    page.evaluate("document.querySelector('#resume').scrollIntoView({behavior: 'instant'})")
    assert page.locator('[role=tab]').evaluate_all("tabs => tabs.map(t => t.getAttribute('aria-controls'))") == TABS
    assert page.locator(".project").count() == 5
    assert page.locator(".skills li").count() == 29

    page.locator("#tab-projects").focus()
    start = page.evaluate("scrollY")
    for name in TABS:
        if name != "projects":
            page.keyboard.press("ArrowRight")
        check_tab(page, name)
        assert abs(page.evaluate("scrollY") - start) < 2
    for key in ["Home", "End", "Home"]:
        page.keyboard.press(key)
    check_tab(page, "projects")
    page.evaluate("window.scrollBy({top: 400, behavior: 'instant'})")
    page.locator("#tab-work").click()
    check_tab(page, "work")
    assert page.locator("[data-since]").inner_text()
    assert page.evaluate("""document.querySelector('.panels').getBoundingClientRect().top >=
                            document.querySelector('.tab-strip').getBoundingClientRect().bottom - 1""")

    page.locator(".unlock").first.click()
    page.wait_for_selector("#catpcha[open]")
    page.keyboard.press("ArrowRight")
    page.keyboard.press("Escape")
    page.wait_for_selector("#catpcha", state="hidden")
    check_tab(page, "work")
    assert not errors, errors
    page.close()
    print(f"{width}×{height}, reduced motion = {reduce} — OK")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        chrome = playwright.chromium.launch(executable_path=which("google-chrome"))
        for size in SIZES:
            check_page(chrome, *size)
        check_page(chrome, 390, 844, reduce=True)
        chrome.close()
