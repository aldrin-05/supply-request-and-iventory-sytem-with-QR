const names = [
    "Overview",
    "Requests",
    "Inventory",
    "Stock movements",
    "Reports",
    "Audit trail",
  ],
  paths = [
    "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    "M8 4H5v18h14V4h-3M8 2h8v4H8zM9 11h6M9 16h6",
    "M2 7l10-5 10 5v10l-10 5-10-5zM2 7l10 5 10-5M12 12v10M7 5l10 5",
    "M3 7h18l-5-5M21 17H3l5 5",
    "M4 20V10h3v10zM11 20V4h3v16zM18 20v-7h3v7z",
    "M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v6l4 2",
    "M12 3L2 21h20zM12 10v4m0 3v1",
    "M4 12l5 5L20 6",
  ];
function icon(i) {
  return (
    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    paths[i] +
    '"/></svg>'
  );
}
brand.innerHTML = "<i class=primary>" + icon(2) + "</i> SupplyDesk";
const key = "supplydesk1",
  now = () => Date.now(),
  day = 86400000,
  date = (t) =>
    new Date(t).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
  esc = (x) =>
    String(x)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;"),
  dept = [
    "Registrar",
    "College of Engineering",
    "Human Resources",
    "University Library",
    "Finance Office",
  ],
  code = (i) => "SUP-" + String(i + 1).padStart(3, "0");
function seed() {
  let items = [
      "Bond paper A4",
      "Ballpoint pen • black",
      "Manila folder",
      "Printer ink • black",
      "Staples No. 35",
      "Sticky notes",
      "Whiteboard marker",
      "Envelope • long",
      "Packing tape",
      "Binder clips",
      "Scissors",
      "Correction tape",
    ].map((n, i) => ({
      n,
      u: "ream box piece bottle box pad piece piece roll box pair piece".split(
        " ",
      )[i],
      q: [62, 8, 130, 0, 38, 50, 6, 95, 44, 32, 27, 55][i],
      min: 10,
    })),
    req = [],
    log = [];
  for (let j = 0; j < 60; j++) {
    let i = j % 12,
      t = now() - Math.floor(j / 2) * day,
      id = "REQ-" + (1060 - j),
      q = (j % 5) + 1,
      s =
        [
          "Pending",
          "Approved",
          "Released",
          "Pending",
          "Approved",
          "Rejected",
          "Pending",
          "Approved",
        ][j] || "Released";
    req.push({
      id,
      t,
      d: dept[j % 5],
      s,
      a: [[i, q]],
      why: "Department office supplies",
      note: s === "Rejected" ? "Duplicate allocation" : "",
    });
    if (s === "Released")
      log.push({ t, i, q: -q, type: "Issue", ref: id, r: "Supply staff" });
    if (j % 4 === 0)
      log.push({
        t,
        i: 2,
        q: 5,
        type: "Receipt",
        ref: "Sample delivery",
        r: "Supply staff",
      });
  }
  items.forEach((x, i) =>
    log.push({
      i,
      t: now() - 30 * day,
      q: x.q - log.filter((l) => l.i === i).reduce((a, b) => a + b.q, 0),
      type: "Opening",
      ref: "Sample balance",
      r: "Supply staff",
    }),
  );
  return { items, req, log };
}
const postgres = window.postgresMode;
let snapshot;
async function syncDatabase(command) {
  const response = await fetch(
    "/api/state",
    command
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(command),
        }
      : { cache: "no-store" },
  );
  const next = await response.json();
  if (response.status === 401) location.replace("/");
  if (!response.ok) throw Error(next.error);
  snapshot = next;
}
if (!postgres && !localStorage[key]) localStorage[key] = JSON.stringify(seed());
let db, page, R, requests, raw, rows;
const btn = (n, a, c = "link") =>
    '<button type=button class="' +
    c +
    '" onclick="' +
    a +
    '">' +
    n +
    "</button>",
  badge = (s, c = s) => '<span class="' + c + '">● &nbsp;' + s + "</span>",
  opts = (a) => a.map((x) => "<option>" + x + "</option>").join(""),
  low = (x) => x.q <= x.min;
function table(h, a) {
  return (
    "<table><tr><th>" +
    h.split("|").join("</th><th>") +
    "</th></tr>" +
    a.map((r) => "<tr><td>" + r.join("</td><td>") + "</td></tr>").join("") +
    "</table>" +
    (a.length ? "" : "<article>No matching records</article>")
  );
}
function go(p, filter = "All") {
  if (postgres && !snapshot) return;
  raw = postgres ? JSON.stringify(snapshot.data) : localStorage[key];
  db = JSON.parse(raw);
  R = role.selectedIndex;
  page = p;
  requests = db.req.filter((x) => R !== 1 || x.d === dept[0]);
  menu.innerHTML =
    "<small> &nbsp; WORKSPACE</small>" +
    names
      .slice(0, R === 1 ? 3 : 6)
      .map((n, i) => btn(icon(i) + n, "go(" + i + ")", i === p ? "active" : ""))
      .join("");
  crumb.innerHTML = "Workspace &nbsp; / &nbsp; <b>" + names[p] + "</b>";
  screenArea.innerHTML =
    '<div class="row wrap"><div><h1>' +
    names[p] +
    "</h1><p>" +
    [
      date(now()) +
        " &nbsp;·&nbsp; " +
        (R === 1 ? dept[0] : "University Supply Office"),
      "Track department requests from submission to release.",
      "Look up supplies by name or scan a code into the search field.",
      "Posted receipts, issues and corrections.",
      "Next week’s demand uses four completed weeks of issues (SES α = 0.3). Empty weeks count as zero. MAE compares the last three weekly predictions with actual issues.",
      "Recorded actions. Sample history includes stock postings.",
    ][p] +
    "</p></div>" +
    (!R && [0, 2, 3].includes(p)
      ? btn("＋ Receive stock", "stock()", "primary")
      : R === 1 && p < 2
        ? btn("＋ New request", "newReq()", "primary")
        : p === 4
          ? btn("Export CSV", "downloadReport()", "primary")
          : "") +
    "</div>";
  if (!p) return overview();
  screenArea.innerHTML +=
    '<div id=filters><input type=search id=query placeholder="Search ' +
    names[p].toLowerCase() +
    '" oninput="list()"> <select aria-label="Filter" id=pick onchange="list()">' +
    opts([
      "All",
      ...[
        [],
        ["Pending", "Approved", "Released", "Rejected"],
        ["Needs attention", "In stock"],
        ["Receipt", "Issue", "Adjustment", "Opening"],
        [],
        [],
      ][p],
    ]) +
    "</select> " +
    (p === 2
      ? btn("Scan QR", "scanItem()", "primary") +
        " " +
        btn("QR labels", "window.openQrLabels()", "")
      : "") +
    "</div><address id=result></address>";
  pick.value = filter;
  pick.hidden = p > 3;
  list();
}
function requestTable(a) {
  return table(
    "Request ID|Department|Supplies|Submitted|Status|",
    a.map((x) => [
      btn(x.id, "detail(" + db.req.indexOf(x) + ")"),
      x.d,
      db.items[x.a[0][0]].n + (x.a.length > 1 ? " +" + (x.a.length - 1) : ""),
      date(x.t),
      badge(x.s),
      btn("View →", "detail(" + db.req.indexOf(x) + ")"),
    ]),
  );
}
function overview() {
  let alerts = db.items.filter(low),
    count = (s) => requests.filter((x) => x.s === s).length;
  screenArea.innerHTML +=
    "<div class=grid>" +
    ["Supply items", "Pending approval", "Ready for release", "Stock alerts"]
      .map((n, i) =>
        btn(
          "<div class=row>" +
            n +
            "<i class=" +
            ["blue", "purple", "green", "orange"][i] +
            ">" +
            icon([2, 1, 7, 6][i]) +
            "</i></div><b>" +
            [
              db.items.length,
              count("Pending"),
              count("Approved"),
              alerts.length,
            ][i] +
            "</b>",
          [
            "go(2)",
            "go(1,'Pending')",
            "go(1,'Approved')",
            "go(2,'Needs attention')",
          ][i],
          "card",
        ),
      )
      .join("") +
    '</div><div class="grid split"><address><article><h2>' +
    (postgres && R === 1 ? "Department issues" : "Stock activity") +
    "</h2><small>Last 7 days</small></article>" +
    chart() +
    "</address><address><article><h2>Stock alerts</h2>" +
    btn("View all →", "go(2,'Needs attention')") +
    "</article>" +
    (alerts
      .sort((a, b) => a.q - b.q)
      .slice(0, 3)
      .map(
        (x) =>
          '<article style="border-top:1px solid #eee"><div><b>' +
          x.n +
          "</b><small>" +
          code(db.items.indexOf(x)) +
          " · Minimum " +
          x.min +
          "</small></div>" +
          badge(x.q ? x.q + " left" : "Out of stock", x.q ? "orange" : "red") +
          "</article>",
      )
      .join("") || "<article>All items above minimum</article>") +
    "</address></div><address><article><h2>Recent requests</h2>" +
    btn("View all →", "go(1)") +
    "</article>" +
    requestTable(requests.slice(0, 5)) +
    "</address>";
}
function chart() {
  let days = Array.from({ length: 7 }, (_, i) => date(now() - (6 - i) * day)),
    a = days.map((d) =>
      ["Receipt", "Issue"].map(
        (k) => db.log.filter((x) => date(x.t) === d && x.type === k).length,
      ),
    ),
    m = Math.max(2, ...a.flat());
  return (
    '<div style="padding:0 20px;color:#66748a;font-size:12px">Movements &nbsp; <b style="color:#3265de">● Receipts</b> &nbsp; <b style="color:#098573">● Issues</b><div style="display:flex;margin:24px 0 38px;height:144px;background:repeating-linear-gradient(#e8edf4 0 1px,transparent 1px 48px);border-bottom:1px solid #ddd">' +
    a
      .map(
        (v, i) =>
          '<div style="flex:1;text-align:center"><div style="height:100%;display:flex;align-items:end;justify-content:center;gap:4px">' +
          v
            .map(
              (q, j) =>
                '<div style="width:24%;max-width:22px;border-radius:4px 4px 0 0;background:' +
                (j ? "#16ad99" : "#386ce5") +
                ";height:" +
                (100 * q) / m +
                '%"><div style="transform:translateY(-17px)">' +
                (q || "") +
                "</div></div>",
            )
            .join("") +
          "</div><small>" +
          days[i].split(",")[0] +
          "</small></div>",
      )
      .join("") +
    "</div></div>"
  );
}

const head =
  "Code|Item|Unit|Balance|Minimum|4 weeks ago|3 weeks ago|2 weeks ago|Last week|Forecast|SES MAE|Naive MAE";
function report(x, i) {
  let w = [0, 0, 0, 0],
    t = new Date();
  t.setHours(0, 0, 0, 0);
  t.setDate(t.getDate() - ((t.getDay() + 6) % 7));
  for (let l of db.log) {
    let j = 4 + Math.floor((l.t - t) / (7 * day));
    if (l.i === i && l.type === "Issue" && j >= 0 && j < 4) w[j] -= l.q;
  }
  let a = w[0],
    e = 0,
    b = 0;
  for (let j = 1; j < 4; j++) {
    e += Math.abs(w[j] - a);
    b += Math.abs(w[j] - w[j - 1]);
    a = 0.3 * w[j] + 0.7 * a;
  }
  return [
    code(i),
    x.n,
    x.u,
    x.q,
    x.min,
    ...w,
    ...[a, e / 3, b / 3].map((n) => n.toFixed(2)),
  ];
}
function downloadReport() {
  let a = document.createElement("a");
  a.href =
    "data:text/csv;charset=utf-8," +
    encodeURIComponent(
      "\ufeff" +
        [head.split("|"), ...rows].map((r) => r.join(",")).join("\r\n"),
    );
  a.download = "stock-report.csv";
  a.click();
}
function list() {
  let match = (r) =>
      r.join(" ").toLowerCase().includes(query.value.trim().toLowerCase()),
    ok = (v) => pick.value === "All" || pick.value === v;
  if (page === 1)
    result.innerHTML = requestTable(
      requests.filter(
        (x) =>
          ok(x.s) &&
          match([
            x.id,
            x.d,
            ...x.a.map(([i]) => db.items[i].n + " " + code(i)),
          ]),
      ),
    );
  if (page === 2)
    result.innerHTML = table(
      "Code|Item|Unit|Balance|Minimum|Status|",
      db.items.flatMap((x, i) =>
        match([code(i), x.n]) && ok(low(x) ? "Needs attention" : "In stock")
          ? [
              [
                code(i),
                x.n,
                x.u,
                x.q,
                x.min,
                badge(
                  !x.q ? "Out of stock" : low(x) ? "Low stock" : "In stock",
                  !x.q ? "red" : low(x) ? "orange" : "green",
                ),
                !R ? btn("Manage", "stock(" + i + ")") : "",
              ],
            ]
          : [],
      ),
    );
  if (page === 4)
    result.innerHTML = table(head, (rows = db.items.map(report).filter(match)));
  if (page === 3 || page === 5)
    result.innerHTML = table(
      "Date & time|Role|Action|Item|Change|Reference / reason",
      db.log
        .filter((l) => page === 5 || (l.q != null && ok(l.type)))
        .map((l) => [
          new Date(l.t).toLocaleString(),
          esc(l.r) + (l.actor ? "<small>" + esc(l.actor) + "</small>" : ""),
          l.type,
          db.items[l.i]?.n || "—",
          l.q > 0 ? "+" + l.q : (l.q ?? "—"),
          esc(l.ref),
        ])
        .filter(match),
    );
}
function openForm(title, body, label, action) {
  f.innerHTML =
    "<div class=row><h2>" +
    title +
    "</h2>" +
    btn("Close", "modal.close()") +
    "</div><hr>" +
    body +
    "<p id=err role=alert></p>" +
    (label ? "<button class=primary>" + label + "</button>" : "");
  let version = raw;
  const revision = snapshot?.revision;
  f.onsubmit = (e) => {
    e.preventDefault();
    let commit = async () => {
      if (!modal.open || !action) return;
      try {
        if (!postgres && localStorage[key] !== version)
          throw Error("Records changed. Close and reopen this form.");
        db = JSON.parse(version);
        const command = action();
        if (postgres) {
          f.inert = true;
          modal.oncancel = (event) => event.preventDefault();
          try {
            await syncDatabase({
              ...command,
              revision,
              username: snapshot.user.username,
            });
          } finally {
            f.inert = false;
            modal.oncancel = null;
          }
        } else localStorage[key] = JSON.stringify(db);
        modal.close();
        go(page);
      } catch (e) {
        err.textContent = e.message;
      }
    };
    !postgres && navigator.locks
      ? navigator.locks.request(key, commit)
      : commit();
  };
  modal.showModal();
}
modal.onclose = () => go(page);
window.onstorage = () => {
  if (!modal.open) go(page);
};
function record(type, ref, i, q) {
  db.log.unshift({ type, ref, i, q, t: now(), r: role.value });
}
function check(v, msg) {
  if (!v) throw Error(msg);
}
const reason =
    '<label>Reason or reference<input id=reasonField required maxlength=160 pattern=".*\\S.*"></label>',
  catalog = () =>
    db.items
      .map(
        (x, i) =>
          '<option value="' +
          i +
          '">' +
          code(i) +
          " · " +
          x.n +
          " (" +
          x.u +
          ")</option>",
      )
      .join("");
function stock(i = 0) {
  openForm(
    "Manage stock",
    "<label>Supply<select id=item>" +
      catalog() +
      "</select></label><label>Action<select id=operation>" +
      opts(["Receipt", "Adjustment", "Change minimum"]) +
      "</select></label><label>Quantity<input id=amount type=number required min=-99999 max=99999></label><p>Use a signed change for adjustments. For a minimum, enter the new alert threshold.</p>" +
      reason,
    "Save change",
    () => {
      let j = +item.value,
        x = db.items[j],
        q = +amount.value,
        k = operation.selectedIndex,
        ref = reasonField.value.trim();
      check(
        !R &&
          ref &&
          Number.isInteger(q) &&
          (k === 2 ? q >= 0 : k === 0 ? q > 0 : q !== 0 && x.q + q >= 0),
        "Check the quantity and reason. Stock cannot fall below zero.",
      );
      if (k === 2) {
        record("Minimum " + x.min + " → " + q, ref, j);
        x.min = q;
      } else {
        x.q += q;
        record(operation.value, ref, j, q);
      }
      return { kind: operation.value, i: j, q, reason: ref };
    },
  );
  item.value = i;
}
function line() {
  lines.insertAdjacentHTML(
    "beforeend",
    "<div class=row><select aria-label=Supply>" +
      catalog() +
      '</select><input aria-label=Quantity style="width:90px" type=number required min=1 max=99999 value=1>' +
      btn("Remove", "this.parentNode.remove()") +
      "</div>",
  );
}
function newReq() {
  openForm(
    "New request · " + dept[0],
    "<div id=lines></div>" + btn("＋ Add item", "line()") + reason,
    "Submit request",
    () => {
      let a = Array.from(lines.children, (l) => [
          +l.children[0].value,
          +l.children[1].value,
        ]),
        why = reasonField.value.trim(),
        id = "REQ-" + (1001 + db.req.length);
      check(
        R === 1 &&
          why &&
          a.length &&
          new Set(a.map((v) => v[0])).size === a.length &&
          a.every(([i, q]) => db.items[i] && Number.isInteger(q) && q > 0),
        "Enter a reason and choose distinct items with positive quantities.",
      );
      db.req.unshift({ a, id, why, d: dept[0], s: "Pending", t: now() });
      record("Submitted", id);
      return { kind: "Submitted", lines: a, reason: why };
    },
  );
  line();
}
function detail(j) {
  let x = db.req[j],
    review = R === 2 && x.s === "Pending",
    issue = !R && x.s === "Approved";
  openForm(
    x.id + " &nbsp; " + badge(x.s),
    "<b>" +
      x.d +
      "</b><p>" +
      esc(x.why) +
      "</p><address>" +
      table(
        "Supply|Requested|On hand|Issued",
        x.a.map(([i, q]) => [
          db.items[i].n +
            "<small>" +
            code(i) +
            " · " +
            db.items[i].u +
            "</small>",
          q,
          db.items[i].q,
          x.s === "Released" ? q : 0,
        ]),
      ) +
      "</address><p>" +
      esc(x.note || "") +
      "</p>" +
      db.log
        .filter((l) => l.ref === x.id && l.type !== "Issue")
        .map(
          (l) =>
            "<small>" +
            l.type +
            " · " +
            l.r +
            " · " +
            new Date(l.t).toLocaleString() +
            "</small>",
        )
        .join("") +
      (review
        ? "<label>Decision<select id=decision>" +
          opts(["Approved", "Rejected"]) +
          "</select></label>" +
          reason
        : issue
          ? x.a
              .map(
                ([i]) =>
                  "<label>" +
                  db.items[i].n +
                  '<input required placeholder="Scan or type ' +
                  code(i) +
                  '" id="scan' +
                  i +
                  '"></label>' +
                  btn("Scan QR · " + code(i), "scanItem(" + i + ")", ""),
              )
              .join("") +
            '<label><input style="display:inline;width:auto" type=checkbox required> I confirm physical handover of all quantities.</label>'
          : ""),
    review ? "Record decision" : issue ? "Confirm release" : "",
    () => {
      let y = db.req[j];
      if (review) {
        y.note = reasonField.value.trim();
        check(y.note, "Enter a reason");
        y.s = decision.value;
      } else if (issue) {
        for (let [i, q] of y.a) {
          check(
            document
              .getElementById("scan" + i)
              .value.trim()
              .toUpperCase() === code(i),
            "Code mismatch for " + db.items[i].n,
          );
          check(
            db.items[i].q >= q,
            "Insufficient stock for " + db.items[i].n + ". No items released.",
          );
          db.items[i].q -= q;
          record("Issue", y.id, i, -q);
        }
        y.s = "Released";
      } else return;
      record(y.s, y.id);
      return review
        ? { kind: y.s, id: y.id, reason: y.note }
        : {
            kind: y.s,
            id: y.id,
            confirmed:
              postgres && f.querySelector("input[type=checkbox]").checked,
            codes: y.a.map(([i]) =>
              document
                .getElementById("scan" + i)
                .value.trim()
                .toUpperCase(),
            ),
          };
    },
  );
}
if (postgres) {
  document.querySelector("footer small").textContent =
    "Sample data · Local PostgreSQL";
  crumb.insertAdjacentHTML(
    "afterend",
    '<button onclick="location.reload()">PostgreSQL · Refresh</button>',
  );
  const container = role.parentElement;
  role.disabled = true;
  container.hidden = true;
  container.style.display = "none";
  container.insertAdjacentHTML(
    "afterend",
    '<form method="post" action="/logout"><b id="accountName"></b> <button>Sign out</button></form>',
  );
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) location.reload();
  });
  syncDatabase()
    .then(() => {
      const user = snapshot.user;
      role.value = user.role;
      if (user.department) dept[0] = user.department;
      document.getElementById("accountName").textContent =
        user.username + " · " + user.role;
      go(0);
    })
    .catch(() => {
      screenArea.textContent =
        "Cannot load PostgreSQL records. Check the local server and refresh.";
    });
} else go(0);
