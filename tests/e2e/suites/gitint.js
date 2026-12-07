// Per-repository check interval: dialog, list, validation, schedule
const { chromium } = require("playwright");
const { io } = require("socket.io-client");
let fails = 0;
const check = (n, ok, x) => { console.log((ok ? "ok   " : "FAIL ") + n + (ok ? "" : "  -> " + JSON.stringify(x))); if (!ok) fails++; };
const sock = io("http://localhost:5001", { transports: [ "websocket" ] });
const call = (ev, ...args) => new Promise(r => sock.emit("agent", "", ev, ...args, r));
(async () => {
  await new Promise(r => sock.on("connect", r));
  await new Promise(r => sock.emit("login", { username: "admin", password: "Sh0tsPassw0rd!x", token: "" }, r));
  for (const repo of (await call("gitRepoList")).repos ?? []) await call("gitRemoveRepo", repo.id);

  const b = await chromium.launch(); const errors = [];
  const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  p.on("pageerror", e => errors.push(e.message));
  await p.goto("http://localhost:5001/git");
  await p.fill("#floatingInput", "admin"); await p.fill("#floatingPassword", "Sh0tsPassw0rd!x"); await p.click("button[type=submit]");
  await p.waitForTimeout(1500);
  await p.click("button:has-text('Add repository')");
  check("default 5 minutes", await p.inputValue("#repo-interval") === "5");
  const options = await p.$$eval("#repo-interval option", o => o.map(x => x.textContent.trim()));
  check("choices", JSON.stringify(options) === JSON.stringify([ "Every minute", "Every 5 minutes", "Every 15 minutes", "Every 60 minutes" ]), options);
  await p.fill("#repo-url", "http://localhost:5050/homelab.git");
  await p.selectOption("#repo-interval", "15");
  await p.screenshot({ path: process.env.E2E_WORK + "/gitint-dialog.png" });
  await p.click(".dk-modal .modal-footer button:has-text('Add repository')");
  await p.waitForSelector("text=checks every 15 min", { timeout: 10000 }).catch(() => {});
  check("list shows 15", (await p.innerText("body")).includes("checks every 15 min"));
  let repo = (await call("gitRepoList")).repos[0];
  check("stored 15", repo?.fetchMinutes === 15, repo);

  // edit to every minute, without trying the remote again
  await p.click(".git-repo button[aria-label*='ctions'], .git-repo .dk-menu button >> nth=0");
  await p.click("text=Edit repository");
  check("dialog shows 15", await p.inputValue("#repo-interval") === "15");
  await p.selectOption("#repo-interval", "1");
  await p.click(".dk-modal .modal-footer button:has-text('Save')");
  await p.waitForSelector("text=checks every minute", { timeout: 10000 }).catch(() => {});
  check("list shows every minute", (await p.innerText("body")).includes("checks every minute"));

  // validation
  const bad = await call("gitUpdateRepo", repo.id, { fetchMinutes: 7 });
  check("7 refused", !bad.ok && /1, 5, 15 or 60/.test(bad.msg), bad);
  const bad2 = await call("gitAddRepo", { url: "http://localhost:5050/homelab.git", branch: "other", fetchMinutes: "5" });
  check("string refused", !bad2.ok, bad2);

  // schedule: a 1-minute repository is fetched again within ~70 s
  const before = (await call("gitRepoList")).repos[0].fetchedAt;
  let after = before;
  for (let i = 0; i < 20 && after === before; i++) {
    await new Promise(r => setTimeout(r, 5000));
    after = (await call("gitRepoList")).repos[0].fetchedAt;
  }
  check("fetched again on schedule", after !== before, [ before, after ]);

  // German
  await p.evaluate(() => { localStorage.locale = "de"; }); await p.reload(); await p.waitForTimeout(1500);
  check("german", (await p.innerText("body")).includes("prüft jede Minute"));
  await p.evaluate(() => { localStorage.locale = "en"; });

  await call("gitRemoveRepo", repo.id);
  check("no page errors", errors.length === 0, errors);
  console.log(`gitint: fails=${fails}`); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
