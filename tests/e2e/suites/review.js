// Fixes from the code review (review/*.md): one block per finding
const fs = require("fs");
const path = require("path");
const http = require("http");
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

  // NEXT

  console.log(`review: fails=${fails}`); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
