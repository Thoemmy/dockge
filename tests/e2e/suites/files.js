const { chromium } = require("playwright");
let fails = 0;
const check = (n, ok, x) => { console.log((ok ? "ok   " : "FAIL ") + n + (ok ? "" : "  -> " + JSON.stringify(x))); if (!ok) fails++; };
const fs = require("fs"); const CF = process.env.E2E_WORK + "/dk-stacks/nextcloud/compose.yaml"; const orig = fs.readFileSync(CF, "utf-8");
fs.writeFileSync(CF, orig.replace("      - ./data:/var/www/html\n", "      - ./data:/var/www/html\n      - /srv/nextcloud/config:/var/www/html/config\n      - " + process.env.E2E_WORK + "/extshare:/share:ro\n      - /hosthidden/data:/app/data\n      - /hosthidden/missing:/m\n"));
fs.mkdirSync(process.env.E2E_WORK + "/dk-stacks/nextcloud/dumps", { recursive: true }); fs.writeFileSync(process.env.E2E_WORK + "/dk-stacks/nextcloud/dumps/db.sql", "x".repeat(50000));
process.on("exit", () => fs.writeFileSync(CF, orig));
(async () => {
  const b = await chromium.launch(); const errors = [];
  const login = async (opts, url) => { const ctx = await b.newContext(opts); const p = await ctx.newPage();
    p.on("pageerror", e => errors.push(e.message)); p.on("console", m => m.type() === "error" && errors.push(m.text()));
    await p.goto("http://localhost:5001" + url);
    await p.fill("#floatingInput", "admin"); await p.fill("#floatingPassword", "Sh0tsPassw0rd!x"); await p.click("button[type=submit]");
    return p; };
  const p = await login({ viewport: { width: 1440, height: 1000 } }, "/compose/nextcloud?tab=files");
  await p.waitForSelector(".file-row"); await p.waitForTimeout(600);
  const rows = await p.$$eval("#stack-panel-storage section:first-child .file-row", r => r.map(x => x.innerText.replace(/\s+/g, " ")));
  console.log(rows.join("\n"));
  check("tab present", (await p.innerText(".stack-tabs")).includes("Storage"));
  check("data mounted", rows.some(r => r.startsWith("data") && r.includes("mounted in app → /var/www/html")));
  check("dumps leftover", rows.some(r => r.startsWith("dumps") && r.includes("not in compose")));
  check("old-config still mounted", rows.some(r => r.startsWith("old-config") && r.includes("still mounted by nextcloud-app-1")));
  check("compose labelled", rows.some(r => r.startsWith("compose.yaml") && r.includes("compose file")));
  const delBtns = await p.$$eval("#stack-panel-storage button[aria-label^='Delete']", b => b.map(x => x.getAttribute("aria-label")));
  check("only free entries deletable", delBtns.join() === "Delete: dumps,Delete: README.md", delBtns);
  // expand data
  await p.click("button[aria-label='Expand data']"); await p.waitForTimeout(600);
  const inner = await p.$$eval(".file-row", r => r.map(x => x.innerText.replace(/\s+/g, " ")));
  check("data children shown", inner.some(r => r.includes("config.php")));
  // external
  const ext = await p.innerText("#stack-external-title"); check("external section", ext.includes("Mounted from elsewhere"));
  const extText = await p.innerText("#stack-panel-storage section:nth-child(2)");
  check("invisible path hint", extText.includes("/srv/nextcloud/config") && extText.includes("read through Docker"));
  await p.click("button[aria-label^='Expand /'][aria-label$='extshare']"); await p.waitForTimeout(600);
  check("external expands", (await p.innerText("#stack-panel-storage section:nth-child(2)")).includes("photos"));
  await p.click("button[aria-label='Expand /hosthidden/data']"); await p.waitForTimeout(2500);
  const ext2 = await p.innerText("#stack-panel-storage section:nth-child(2)");
  check("hidden read through docker", ext2.includes("read through Docker") && ext2.includes("kuma.db") && ext2.includes("upload"), ext2);
  await p.click("button[aria-label='Expand upload']"); await p.waitForTimeout(2500);
  check("hidden subfolder", (await p.innerText("#stack-panel-storage section:nth-child(2)")).includes("cat.png"));
  await p.click("button[aria-label='Expand /hosthidden/missing']"); await p.waitForTimeout(2500);
  check("missing explained", (await p.innerText("#stack-panel-storage section:nth-child(2)")).includes("doesn't exist on the host yet"));
  check("nothing created", !require("fs").existsSync(process.env.E2E_WORK + "/hidden-root/missing"));
  await p.screenshot({ path: process.env.E2E_WORK + "/files-desk.png", fullPage: true });
  // delete dumps
  await p.click("button[aria-label='Delete: dumps']");
  await p.fill("#delete-path-confirm", "dumps"); await p.click(".dk-modal .modal-footer button:has-text('Delete')"); await p.waitForTimeout(1200);
  const after = await p.$$eval("#stack-panel-storage section:first-child .file-row", r => r.map(x => x.innerText));
  check("dumps deleted", !after.some(r => r.startsWith("dumps")));
  // phone
  const m = await login({ ...require("playwright").devices["iPhone 13"] }, "/compose/nextcloud?tab=files");
  await m.waitForSelector(".file-row"); await m.waitForTimeout(600);
  await m.screenshot({ path: process.env.E2E_WORK + "/files-phone.png", fullPage: true });
  const w = await m.evaluate(() => document.documentElement.scrollWidth); check("phone no overflow", w <= 390, w);
  check("no errors", errors.length === 0, errors);
  await b.close(); console.log(fails ? fails + " FAILED" : "ALL OK"); process.exit(fails ? 1 : 0);
})();
