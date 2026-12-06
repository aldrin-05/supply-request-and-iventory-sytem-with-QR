"""Optional browser check. Requires Playwright and Edge. No physical webcam needed."""

from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge")
    tab = browser.new_page()
    tab.set_default_timeout(6000)
    tab.goto((Path(__file__).resolve().parents[1] / "dist/index.html").as_uri())
    tab.evaluate("""async () => {
      window.feed = document.createElement('canvas');
      feed.width = feed.height = 290;
      const ctx = feed.getContext('2d');
      window.draw = async id => {
        const img = new Image();
        img.src='data:image/png;base64,'+labelImages[id];
        await img.decode();
        ctx.drawImage(img,0,0);
        return jsQR(ctx.getImageData(0,0,290,290).data,290,290).data;
      };
      for(const id of Object.keys(labelImages))
        if(await draw(id)!==id)throw Error(id);
      navigator.mediaDevices.getUserMedia=async ()=>{
        window.camera=feed.captureStream(15);
        await draw('SUP-001');
        const tick=setInterval(()=>{if(!camera.active)clearInterval(tick);else ctx.drawImage(feed,0,0)},80); return camera;
      };
      go(2);
    }""")
    tab.get_by_role("button", name="QR labels", exact=True).click()
    sheet = tab.get_by_role("dialog", name="Item QR labels")
    sheet.wait_for()
    assert sheet.locator("img").count() == 12
    sheet.get_by_role("button", name="Close").click()
    sheet.wait_for(state="detached")
    tab.get_by_text("Scan QR", exact=True).click()
    tab.wait_for_function("query.value==='SUP-001'")
    assert tab.evaluate("camera.getTracks()[0].readyState") == "ended"
    tab.evaluate("go(1);detail(1)")
    tab.get_by_text("Scan QR · SUP-002").click()
    tab.get_by_text("Wrong item", exact=False).wait_for()
    assert tab.locator("#scan1").input_value() == ""
    tab.evaluate("draw('SUP-002')")
    tab.wait_for_function("document.querySelector('#scan1').value==='SUP-002'")
    assert tab.evaluate("db.items[1].q===8 && db.req[1].s==='Approved'")
    tab.locator("#scan1").fill("")
    tab.evaluate("""() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException("Blocked", "NotAllowedError");
      };
    }""")
    tab.get_by_text("Scan QR · SUP-002").click()
    tab.get_by_text("Camera permission denied", exact=False).wait_for()
    tab.get_by_role("dialog", name="Scan item QR").get_by_role("button", name="Close").click()
    tab.locator("#scan1").fill("SUP-002")
    tab.locator("#f input[type=checkbox]").check()
    tab.get_by_role("button", name="Confirm release").click()
    tab.wait_for_function("db.req[1].s==='Released' && db.items[1].q===6")
    browser.close()
    print("QR browser checks passed")
