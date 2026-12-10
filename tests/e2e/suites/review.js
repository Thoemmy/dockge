// Fixes from the code review (review/*.md): one block per finding
const fs = require("fs");
const path = require("path");
const http = require("http");
const { execFileSync } = require("child_process");
const { chromium } = require("playwright");
let fails = 0;
const check = (n, ok, x) => { console.log((ok ? "ok   " : "FAIL ") + n + (ok ? "" : "  -> " + JSON.stringify(x))); if (!ok) fails++; };
const W = process.env.E2E_WORK;
const BASE = "http://localhost:5001";
const PW = "Sh0tsPassw0rd!x";

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
  await p.goto(BASE + "/");
  await p.fill("#floatingInput", "admin"); await p.fill("#floatingPassword", PW); await p.click("button[type=submit]");
  await p.waitForSelector(".rail__item", { timeout: 15000 });
  const main = (...args) => p.evaluate(a => new Promise(r => document.querySelector("#app")._vnode.component.proxy.getSocket().emit(...a, r)), args);
  const agent = (...args) => p.evaluate(a => new Promise(r => document.querySelector("#app")._vnode.component.proxy.emitAgent("", ...a, r)), args);

  // ---- 5.1 Stack names outside save: no path out of the stacks folder
  const decoy = path.join(W, "decoy");
  fs.mkdirSync(decoy, { recursive: true });
  fs.writeFileSync(path.join(decoy, "compose.yaml"), "services:\n  x:\n    image: nginx\n");
  fs.writeFileSync(path.join(decoy, ".env"), "SECRET=decoy-secret\n");
  let r = await agent("getStack", "../decoy");
  check("5.1 getStack(../decoy) refused", !r.ok && !JSON.stringify(r).includes("decoy-secret"), r);
  for (const name of [ "../decoy", "..", ".", "", "nextcloud/data", "Nextcloud" ]) {
    r = await agent("deleteStack", name);
    check(`5.1 deleteStack(${JSON.stringify(name)}) refused`, !r.ok, r);
  }
  check("5.1 decoy folder still there", fs.existsSync(path.join(decoy, "compose.yaml")));
  check("5.1 stacks folder untouched", fs.existsSync(path.join(W, "dk-stacks", "nextcloud")));
  r = await agent("startStack", "../decoy");
  check("5.1 startStack(../decoy) refused", !r.ok, r);

  // ---- 12.1 An upload that breaks off must not replace the file
  const VOL = "nextcloud_nextcloud-data";
  const target = path.join(W, "fakevols", VOL, "data", "readme.txt");
  const original = fs.readFileSync(target, "utf-8");
  const put = (ticket, headers, body, abort) => new Promise(resolve => {
    const req = http.request(`${BASE}/api/volume-files/upload/${ticket}?name=readme.txt`, { method: "PUT", headers }, res => {
      let text = ""; res.on("data", c => text += c); res.on("end", () => resolve({ status: res.statusCode, text }));
    });
    req.on("error", () => resolve({ status: 0, text: "aborted" }));
    req.write(body);
    if (abort) {
      setTimeout(() => { req.destroy(); setTimeout(() => resolve({ status: 0, text: "aborted" }), 1500); }, 300);
    } else {
      req.end();
    }
  });
  const ticket = async () => (await agent("volumeFileUpload", VOL, "data", true)).ticket;
  r = await put(await ticket(), { "content-length": "100000" }, "only a part", true);
  await p.waitForTimeout(1500);
  check("12.1 broken-off upload leaves the file as it was", fs.readFileSync(target, "utf-8") === original, fs.readFileSync(target, "utf-8").slice(0, 80));
  check("12.1 no leftover part file", !fs.existsSync(target + ".kontama-upload"));
  r = await put(await ticket(), { "transfer-encoding": "chunked" }, "no size given", false);
  check("12.1 upload without a size refused", r.status >= 400 && fs.readFileSync(target, "utf-8") === original, r);
  r = await put(await ticket(), { "content-length": String(Buffer.byteLength(original)) }, original, false);
  check("12.1 complete upload still works", r.status === 200 && fs.readFileSync(target, "utf-8") === original, r);

  // ---- 8.1 / 17.1 "Sync & deploy" from Git goes through enforcement
  execFileSync("bash", [ path.join(W, "gitreset.sh") ], { env: process.env });
  // The image with a critical CVE on the KEV list in the fake scan data
  execFileSync("sh", [ "-c", "cd gitsrv/work && sed -i 's#image: nginx:1.27#image: localhost:5055/nginx:alpine#' apps/web/compose.yaml && git commit -qam 'KEV image' && git push -q ../repos/homelab.git main 2>/dev/null" ], { cwd: W });
  // gitreset.sh may have just started the test Git server
  for (let i = 0; i < 40; i++) {
    r = await agent("gitAddRepo", { url: "http://localhost:5050/homelab.git" });
    if (r.ok || !/ECONNREFUSED/.test(r.msg ?? "")) break;
    await p.waitForTimeout(250);
  }
  const repoList = await agent("gitRepoList");
  const repoId = repoList.repos?.[0]?.id;
  r = await agent("gitImportStacks", repoId, [ { path: "apps/web", name: "gweb" } ]);
  check("8.1 Git stack imported", r.ok, r);
  const callsFile = path.join(W, "docker-calls.log");
  const ups = () => (fs.existsSync(callsFile) ? fs.readFileSync(callsFile, "utf-8") : "").split("\n").filter(l => l.startsWith("gweb compose") && / up /.test(l + " ")).length;
  const scanBefore = (await agent("scanStatus")).status?.settings?.enabled ?? false;
  await agent("setScanSetting", "enabled", true);
  await agent("setEnforcementSetting", "enabled", true);
  await agent("setEnforcementSetting", "signatures", false);
  await agent("setEnforcementSetting", "kev", true);
  let before = ups();
  r = await agent("gitSyncStack", "gweb", true);
  check("8.1 sync & deploy blocked like a deploy", !r.ok && r.msg === "enforcementBlocked" && Array.isArray(r.blocked) && ups() === before, r);
  let act = (await agent("activityList", 20)).activity ?? [];
  check("8.1 block logged", act.some(e => e.stack === "gweb" && e.action === "enforce_blocked"), act.slice(0, 3));
  r = await agent("gitSyncStack", "gweb", true, { force: true });
  act = (await agent("activityList", 20)).activity ?? [];
  check("8.1 admin can deploy anyway, logged", r.ok && ups() === before + 1 && act.some(e => e.stack === "gweb" && e.action === "enforce_override" && e.username === "admin"), r);
  r = await agent("gitSyncStack", "gweb");
  check("8.1 sync without deploy still works", r.ok, r);

  // NEXT

  // ---- 17.2 Only admins can deploy anyway
  r = await main("addUser", { username: "eddi", password: PW + "e", role: "editor" });
  const eddiId = r.user?.id;
  const ectx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  const e = await ectx.newPage();
  await e.goto(BASE + "/");
  await e.fill("#floatingInput", "eddi"); await e.fill("#floatingPassword", PW + "e"); await e.click("button[type=submit]");
  await e.waitForSelector(".rail__item", { timeout: 15000 });
  const eagent = (...args) => e.evaluate(a => new Promise(r => document.querySelector("#app")._vnode.component.proxy.emitAgent("", ...a, r)), args);
  before = ups();
  r = await eagent("restartStack", "gweb");
  check("17.2 editor: blocked like everyone", !r.ok && r.msg === "enforcementBlocked", r);
  for (const [ ev, ...args ] of [ [ "restartStack", "gweb", { force: true } ], [ "startStack", "gweb", { force: true } ], [ "gitSyncStack", "gweb", true, { force: true } ] ]) {
    r = await eagent(ev, ...args);
    check(`17.2 editor: ${ev} anyway refused`, !r.ok && r.msg !== "enforcementBlocked" && ups() === before, r);
  }
  const audit = (await main("auditPage", { category: "auth" })).entries ?? [];
  check("17.2 refusal in the audit log", audit.some(x => x.action === "permission_denied" && x.username === "eddi"), audit.slice(0, 3));
  await e.goto(BASE + "/compose/gweb");
  await e.waitForSelector(".stack-toolbar", { timeout: 10000 });
  const btn = e.locator(".stack-toolbar button:has-text('Restart'), .stack-toolbar button:has-text('Start')").first();
  await btn.click();
  await e.waitForSelector(".enforcement-dialog", { timeout: 20000 });
  const dlg = await e.innerText(".enforcement-dialog");
  check("17.2 editor: dialog shows why, no 'anyway' button", dlg.includes("localhost:5055/nginx:alpine") && !dlg.includes("Restart anyway") && dlg.includes("Only an admin can go ahead anyway"), dlg);
  await e.waitForTimeout(600); await e.screenshot({ path: path.join(W, "review-enforce-editor.png") });
  await ectx.close();
  await main("deleteUser", eddiId);

  // Clean up
  await agent("setEnforcementSetting", "enabled", false);
  await agent("setScanSetting", "enabled", scanBefore);
  await agent("deleteStack", "gweb");
  execFileSync("bash", [ path.join(W, "gitreset.sh") ], { env: process.env });

  console.log(`review: fails=${fails}`); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
