import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const js = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
function demo() {
  const ui = {
    window: {},
    navigator: {},
    localStorage: {},
    document: { getElementById: (id) => ui[id] },
  };
  for (const id of "brand role menu crumb screenArea modal f pick result query reasonField err decision scan0 scan3".split(
    " ",
  ))
    ui[id] = { value: "", selectedIndex: 0 };
  ui.modal.showModal = () => (ui.modal.open = true);
  ui.modal.close = () => (ui.modal.open = false);
  runInNewContext(js, ui);
  ui.submit = () => ui.f.onsubmit({ preventDefault() {} });
  ui.state = () => JSON.parse(ui.localStorage.supplydesk1);
  return ui;
}
test("approval preserves stock and release posts once with the correct code", () => {
  const u = demo();
  u.role.selectedIndex = 2;
  u.go(1);
  u.detail(0);
  u.reasonField.value = "Reviewed";
  u.decision.value = "Approved";
  u.submit();
  assert.equal(u.state().req[0].s, "Approved");
  assert.equal(u.state().items[0].q, 62);
  u.role.selectedIndex = 0;
  u.go(1);
  u.detail(0);
  u.scan0.value = "SUP-002";
  u.submit();
  assert.match(u.err.textContent, /mismatch/);
  u.scan0.value = "SUP-001";
  u.submit();
  u.submit();
  assert.equal(u.state().req[0].s, "Released");
  assert.equal(u.state().items[0].q, 61);
});
test("a shortage on the second line leaves all saved records unchanged", () => {
  const u = demo(),
    data = u.state();
  data.req[0].s = "Approved";
  data.req[0].a = [
    [0, 1],
    [3, 1],
  ];
  u.localStorage.supplydesk1 = JSON.stringify(data);
  u.go(1);
  u.detail(0);
  u.scan0.value = "SUP-001";
  u.scan3.value = "SUP-004";
  u.submit();
  assert.match(u.err.textContent, /Insufficient/);
  assert.deepEqual(u.state(), data);
});
