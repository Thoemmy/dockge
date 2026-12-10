// Fixes from the code review (review/*.md): one block per finding
const fs = require("fs");
const path = require("path");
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

  // NEXT

  console.log(`review: fails=${fails}`); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
