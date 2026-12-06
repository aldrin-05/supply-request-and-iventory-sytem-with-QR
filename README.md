#  Supply Inventory Management Supply 
allenvasquez123 yung lahat ng password

A university supply office prototype based on Group 8’s supply request and inventory design. Departments request supplies, a supervisor reviews each request, and supply staff record the physical handover.

[Open the public GitHub Pages demo](https://aldrin-05.github.io/supplydesk-demo/). Roles are simulated and records stay in your browser. Use sample data only. For sign-in and enforced permissions, use the local PostgreSQL app below.

## Local PostgreSQL on Windows

Use Python 3.12 (64-bit) on Windows. From the repository root in PowerShell, run the following once.

```powershell
py -3.12 -m venv ..\.venv
..\.venv\Scripts\python -m pip install -r server/requirements.txt
```

Double-click **Start SupplyDesk.cmd** and open [the local app](http://127.0.0.1:8080). Look for **PostgreSQL · Refresh**. Use this button to load changes from another browser. Both services listen only on this computer. If the app is already running, just open the link.

The launcher starts PostgreSQL on port 55432 and a Flask API served by Waitress on port 8080. It creates a dedicated cluster and random password in the sibling folder `../supplydesk-data/`. Keep this folder private and outside Git. The API seeds synthetic records once and stores the workspace in one versioned JSONB row in the `supplydesk` table. Each write locks the row and checks the revision and business rules before committing. This simple design serializes writes and is intended for small demos.

Close the launcher or press Ctrl+C to stop the web app. To stop the database too, run `..\.venv\Scripts\python server/local.py --stop-db`. Restarting preserves records. To test transactions while PostgreSQL is running, run `..\.venv\Scripts\python server/test_db.py`. The test creates and removes an isolated schema.

### Sign-in and access

The existing local demo has four accounts. Open [SupplyDesk](http://127.0.0.1:8080) and use the username for your role.

passwords: allenvasquez123

| Username | Role |
| --- | --- |
| `requester` | Requester for the Registrar |
| `supervisor` | Supervisor |
| `supply-staff` | Supply staff |
| `management` | Management (read-only) |

These four accounts share one password for local demonstrations. The Windows owner can find it in the restricted file `../supplydesk-data/README.md`, outside this repository. Later resets do not update that file. Anyone with the password can use every role. Use sample data only and assign unique passwords before sharing access.

Fresh installations have no accounts. To create one, double-click **Manage Accounts.cmd** as the Windows owner. Enter a username, choose one role and, for a requester, a department. Enter a unique password of 12–128 characters twice. Repeat for other users. There are no preset passwords or public registration. To reset a password, change a role or revoke access, enter the existing username in the same tool. Existing sessions for that account are revoked. Avoid reusing usernames because audit entries retain the original name.

| Role | Records visible | Permitted changes |
| --- | --- | --- |
| Requester | Inventory and own department’s requests and related history | Submit for the assigned department |
| Supervisor | All departments, stock, reports and audit | Approve or reject pending requests |
| Supply staff | All departments, stock, reports and audit | Receive, adjust, change thresholds and release approved requests |
| Management | All departments, stock, reports and audit | None |

PostgreSQL stores password hashes and session digests in separate tables. Sessions expire after eight hours. Five failed sign-ins lock an account for five minutes. Sign out when finished and close other tabs on shared computers. New transactions include the signed-in username. Older records retain their original attribution.

Keep this app on loopback. Account administration relies on Windows file permissions. Anyone with access to the database credentials can administer accounts. The HTTP session cookie is for local use only. Online deployment requires HTTPS, secure cookies and updated origin and host settings. There are no automatic backups. Use synthetic data only. Browser records are never imported or overwritten. The hosted demo and standalone file use separate browser storage.

## Standalone browser demo

Download the repository ZIP and extract it, or clone the repository. Open `dist/index.html` in a modern browser with local storage enabled. The file includes all styles and scripts. No package installation is required.

If your browser blocks storage for local files, run the following from the repository root with Python 3, then open [localhost](http://localhost:8000).

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

## Try a request

In PostgreSQL mode, sign out and sign back in with the corresponding account at each step. The role selector is exclusive to the standalone demo.

1. Choose **Requester** under **Demo role**. Select **New request**, request one ream of Bond paper A4, and enter a reason. Note the request ID.
2. Switch to **Supervisor**, open that ID in **Requests**, and approve it with a reason. The stock balance stays unchanged.
3. Switch to **Supply staff**, open the approved request, type `SUP-001` or use a scanner that enters text, and confirm handover. Every code and balance must pass before the release is saved.
4. Check **Stock movements** for the issue and **Audit trail** for the decision and release. In **Inventory**, use **Manage** to post receipts or adjustments and change minimum stock levels.
5. Switch to **Management** to review alerts and export **Reports** as CSV. Forecasts use simple exponential smoothing over four completed weeks of issues. Weeks without issues count as zero.

## Scan item QR codes

Open Inventory → QR labels to print the catalog or display a label on another device. Each QR contains only the plain item code, such as `SUP-001` for Bond paper A4. Choose Scan QR, allow camera access, and show one label at a time. Use HTTPS or the local server. If the camera is blocked or unavailable, type the code or use a scanner that enters text.

On an approved request, supply staff can scan each line separately. A different or unknown code is rejected. Scanning alone never posts a stock movement. Confirm physical handover and release as usual.

Video is decoded on-device with bundled jsQR 1.4.0 (Apache 2.0, see `src/vendor/LICENSE`). The app does not upload or store camera frames. The labels in `src/labels.js` correspond to the fixed sample catalog.

## Run the seven proof-of-concept scenarios

Start local PostgreSQL with **Start SupplyDesk.cmd**. With Edge installed, run these commands from the repository root in PowerShell. Playwright is only needed for POC-03.

```powershell
..\.venv\Scripts\python -m pip install playwright
..\.venv\Scripts\python server/poc.py
```

To run one scenario, append its test name, for example `Scenarios.test_06_competing_requests`. Each case creates and removes a temporary PostgreSQL schema with synthetic accounts and records. The Flask test client calls the real API handlers. No demo login is needed.

| Scenario and test code | What must happen | Application code |
| --- | --- | --- |
| [01 Approval](server/poc.py#L118) | Preserve balances and record the decision | [Request handling](server/app.py#L51) |
| [02 Permissions](server/poc.py#L128) | Reject anonymous and forbidden actions and limit requester history to one department | [Sessions](server/auth.py#L55), [API access](server/app.py#L136) |
| [03 Item verification](server/poc.py#L150) | Reject incorrect codes and unconfirmed releases. Allow manual entry after camera denial | [Scanner](src/scanner.js), [release form](src/app.js#L578), [browser test](tests/qr_browser.py) |
| [04 Shortage](server/poc.py#L162) | Leave all records unchanged when the second item is short | [Release checks](server/app.py#L115) |
| [05 Concurrent release](server/poc.py#L172) | Accept one release, reject the stale attempt and block a retry | [Transaction and revision check](server/app.py#L136) |
| [06 Competing requests](server/poc.py#L212) | Leave one of five reams after two attempts to release four | [Stock check](server/app.py#L121) |
| [07 Persistence](server/poc.py#L226) | Recover the same records and audit history from a fresh app process | [Initialization](server/app.py#L20), [audit entries](server/app.py#L56) |

POC-03 tests the standalone UI with simulated video and tests the API separately. Verify a physical webcam with a printed label before reporting hardware compatibility. POC-07 leaves the database and running web server online. It does not test crash recovery or backups.

## Repository layout

| Path | Purpose |
| --- | --- |
| `server/` | Local PostgreSQL launcher, API, seed data, dependencies and integration test |
| `src/index.html` | Page layout, navigation and form dialog |
| `src/styles.css` | Desktop and mobile styling |
| `src/app.js` | Sample data, screens, transactions, storage and reports |
| `scripts/build.mjs` | Combines the source files and bundled QR decoder into one HTML file |
| `dist/index.html` | Generated standalone app for distribution and hosting |
| `tests/workflow.test.mjs` | Workflow tests using simulated browser controls |
| `.openai/hosting.json` | Sites configuration pointing to `dist` |

## Change and verify the app

Edit the files in `src`. To preview changes directly, serve `src` instead of `dist` in the Python command above. With Node.js 22 or later, run the following from the repository root.

```sh
node scripts/build.mjs
node scripts/build.mjs --check
node --test
```

Commit the regenerated `dist/index.html` alongside the source changes. Publishing to Sites is a separate step from pushing to GitHub.

## Browser-only demo data and limits

Use synthetic data only. The role selector simulates permissions, and the requester represents the Registrar. There is no authentication, shared database or email service. Records stay in the current browser profile and origin. The audit trail is editable through browser storage, and CSV reports are not backups.

To reset the demo, remove only the `supplydesk1` local storage entry for the app in browser developer tools and reload. This permanently discards local changes and restores the sample records.
