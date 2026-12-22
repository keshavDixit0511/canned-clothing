"""Run via bun run test:storefront against the launcher's disposable catalogue."""
import os
import sys
from pathlib import Path


def report_check_failure(kind, error, traceback):
    # CI uses only public fixtures. Report the failing source line without request contents.
    if os.environ.get("GITHUB_ACTIONS"):
        location = 1
        frame = traceback
        while frame:
            if frame.tb_frame.f_code.co_filename == __file__:
                location = frame.tb_lineno
            frame = frame.tb_next
        print(f"::error file=tests/browser/storefront.py,line={location}::{kind.__name__} in browser check")
    sys.__excepthook__(kind, error, traceback)


sys.excepthook = report_check_failure

from playwright.sync_api import expect, sync_playwright

base = sys.argv[1]


def check_layout(page, tag, width):
    page.evaluate("document.fonts.ready")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (tag, width)
    assert page.locator("h1").count() == 1
    assert page.locator('a[href="/checkout"], a[href="/cart"]').count() == 0
    if os.environ.get("STOREFRONT_SCREENSHOTS"):
        Path(".tmp").mkdir(exist_ok=True)
        page.screenshot(path=f".tmp/{tag}{width}.png")


def audit(page, tag):
    if not page.evaluate("!!window.axe"):
        page.add_script_tag(path="node_modules/axe-core/axe.min.js")
    issues = page.evaluate("""async () => (await axe.run(document, {
      runOnly: {type:"tag", values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa","best-practice"]}
    })).violations.map(i => [i.id, i.nodes.slice(0, 3).map(n => n.target)])""")
    assert not issues, (tag, issues)
    print("Passed", tag, page.viewport_size["width"], flush=True)


def browse(page):
    page.keyboard.press("Tab")
    expect(page.get_by_text("Skip to content")).to_be_focused()
    page.keyboard.press("Enter")
    expect(page.locator("#main-content")).to_be_focused()
    page.get_by_label("Search collection").click()
    search = page.get_by_label("Search products")
    expect(search).to_be_focused()
    search.press_sequentially("all")
    expect(page.get_by_text("No matching styles")).to_be_visible()
    page.get_by_role("button", name="Show all styles").click()
    expect(search).to_have_value("")
    expect(search).to_be_focused()
    page.get_by_label("Filter by activity").select_option("daily")
    cards = page.locator(".store-card")
    expect(cards).to_have_count(2)
    page.get_by_label("Sort products").select_option("price_asc")
    expect(cards.first).to_contain_text("Essential Tee")
    search.press_sequentially("forest")
    expect(cards).to_have_count(1)
    expect(cards.first).to_contain_text("Essential Tee")
    page.get_by_label("Search collection").click()
    expect(search).to_be_focused()
    expect(search).to_have_value("forest")
    cards.first.click()
    expect(page.locator("h1")).to_contain_text("Essential Tee")


def join(page, retry):
    submit = page.get_by_role("button", name="Join waitlist", exact=True)
    if os.getenv("STOREFRONT_SCREENSHOTS"):
        page.locator(".waitlist-form").scroll_into_view_if_needed()
        page.screenshot(path=f".tmp/form{page.viewport_size['width']}.png")
    if retry:
        submit.click()
        expect(page.locator("#name")).to_be_focused()
        expect(page.locator(".field-error")).to_have_count(7)
        audit(page, "errors")
    page.locator("#name").fill("Storefront Test")
    page.locator("#email").fill("Storefront@example.test")
    page.locator("#phone").fill("+91 98765 43210")
    for name in ["likedConcept", "wouldRecommend", "willingToPayRange"]:
        page.locator(f'input[name="{name}"]').first.check()
    page.get_by_role("checkbox", name="I agree", exact=False).check()
    if retry:
        page.route("**/api/leads", lambda route: route.fulfill(status=503, json={"error": "Try again"}), times=1)
        submit.click()
        expect(page.locator(".waitlist-form [role=alert]")).to_have_text("Try again")
        expect(page.locator("#name")).to_have_value("Storefront Test")
        expect(page.locator(":checked")).to_have_count(4)
    submit.click()
    expect(page.locator(".waitlist-success")).to_be_focused()
    audit(page, "confirmation")


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel=os.getenv("STOREFRONT_BROWSER", "msedge"), headless=True)
    for width in (390, 1366, 320, 768):
        page = browser.new_page(viewport={"width": width, "height": 844}, reduced_motion="reduce",
                                has_touch=width < 1000, is_mobile=width < 1000)
        page.set_default_timeout(12000)
        page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base + "/") else route.abort())
        page.goto(base, wait_until="load")
        response = page.request.get(base + "/api/health")
        assert response.ok and response.json() == {"ready": True}
        assert response.headers["x-content-type-options"] == "nosniff"
        assert response.headers["x-frame-options"] == "DENY"
        expect(page.locator(".store-card")).to_have_count(3)
        expect(page.locator(".spin-control")).to_be_hidden()
        check_layout(page, "home", width)
        audit(page, "home")
        if width == 1366:
            page.emulate_media(reduced_motion="no-preference")
            page.get_by_role("button", name="Spin tin").click()
            page.locator(".hero-art canvas, .hero-visual [role=status]").wait_for(state="visible")
            if page.locator(".hero-art canvas").count():
                page.get_by_role("button", name="Stop spin").click()
                expect(page.locator(".hero-art canvas")).to_have_count(0)
                print("Verified 3D start and stop", flush=True)
            else:
                print("3D unavailable on this device, checking the still illustration", flush=True)
            expect(page.locator(".hero-art .tin-art")).to_be_visible()
            page.emulate_media(reduced_motion="reduce")
        if width == 390:
            assert page.request.get(base + "/api/products/private-sample").status == 404
            assert "private-sample" not in page.request.get(base + "/sitemap.xml").text()
            assert page.request.get(base + "/api/leads").status in (401, 403)
            assert page.request.post(base + "/api/payment", data={}).status == 403
            assert page.request.get(base + "/checkout", max_redirects=0).status == 307
            browse(page)
        page.goto(base + "/products", wait_until="domcontentloaded")
        expect(page.locator(".store-card")).to_have_count(8)
        check_layout(page, "list", width)
        audit(page, "collection")
        page.goto(base + "/products/sample-0", wait_until="load")
        check_layout(page, "detail", width)
        if width <= 540:
            assert page.locator("#name").bounding_box()["y"] < page.locator("#email").bounding_box()["y"]
        audit(page, "product")
        if width in (390, 1366):
            join(page, retry=width == 390)
        page.close()
    # Simulate a phone without a WebGL context and check the fallback stays usable.
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base + "/") else route.abort())
    page.add_init_script("""const getContext = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(kind, ...params) {
        if (kind.startsWith("webgl")) return null
        return getContext.call(this, kind, ...params)
      }""")
    page.goto(base, wait_until="load")
    check_layout(page, "motion", 390)
    page.get_by_role("button", name="Spin tin").click()
    expect(page.get_by_text("3D unavailable")).to_be_visible(timeout=15000)
    expect(page.locator(".hero-art .tin-art")).to_be_visible()
    for path in ("/privacy", "/terms"):
        page.goto(base + path, wait_until="load")
        audit(page, path)
    browser.close()
