const { chromium } = require("playwright");
let fails = 0;
const check = (n, ok, x) => { console.log((ok ? "ok   " : "FAIL ") + n + (ok ? "" : "  -> " + JSON.stringify(x))); if (!ok) fails++; };
(async () => {
  const b = await chromium.launch(); const errors = [];
  const login = async (opts, url) => { const ctx = await b.newContext(opts); const p = await ctx.newPage();
    p.on("pageerror", e => errors.push(e.message)); p.on("console", m => m.type() === "error" && errors.push(m.text()));
    await p.goto("http://localhost:5001" + url);
    await p.fill("#floatingInput", "admin"); await p.fill("#floatingPassword", "Sh0tsPassw0rd!x"); await p.click("button[type=submit]");
    return p; };
  const p = await login({ viewport: { width: 1440, height: 900 } }, "/compose/nextcloud");
  await p.waitForSelector("#stack-tab-logs"); await p.click("#stack-tab-logs");
  await p.waitForSelector(".logs__line"); await p.waitForTimeout(2500);
  const rows = await p.$$eval(".logs__line", els => els.map(e => [e.querySelector(".logs__time")?.textContent, e.querySelector(".logs__service")?.textContent, e.querySelector(".logs__text").textContent, e.className]));
  check("lines parsed with time + service", rows.length >= 5 && /^\d\d:\d\d:\d\d$/.test(rows[0][0]) && rows[0][1] === "app", rows.slice(0, 3));
  check("ANSI stripped, error level", rows.some(r => r[2].startsWith("ERROR Could not reach") && r[3].includes("--error")), rows.map(r => r[2]));
  check("warning level", rows.some(r => r[2].includes("[Warning]") && r[3].includes("--warn")), null);
  const chips = await p.$$eval(".logs__chip", els => els.map(e => e.textContent.trim()));
  check("chips: All + services", JSON.stringify(chips) === JSON.stringify(["All", "app", "db", "redis"]), chips);
  await p.screenshot({ path: "shots8/logs.png" });
  await p.click(".logs__chip:has-text('db')"); await p.waitForTimeout(300);
  const svc = await p.$$eval(".logs__service", els => [...new Set(els.map(e => e.textContent))]);
  check("db chip filters", JSON.stringify(svc) === '["db"]' && p.url().includes("service=db"), [svc, p.url()]);
  await p.click(".logs__chip:has-text('All')");
  await p.fill(".logs__filter", "status.php"); await p.waitForTimeout(300);
  const marks = await p.$$eval(".logs__line mark", els => els.map(e => e.textContent));
  check("filter + highlight", marks.length === 1 && marks[0] === "status.php", marks);
  await p.fill(".logs__filter", ""); 
  const before = await p.$$eval(".logs__line", e => e.length); await p.waitForTimeout(4500);
  const after = await p.$$eval(".logs__line", e => e.length);
  check("follows new lines", after > before, [before, after]);
  const atEnd = await p.$eval(".logs__body", e => e.scrollHeight - e.scrollTop - e.clientHeight < 40);
  check("scrolled to end", atEnd, null);
  // service row logs button
  await p.click("#stack-tab-overview"); await p.waitForTimeout(500);
  await p.click("button[aria-label='Logs of redis']"); await p.waitForTimeout(800);
  check("row Logs button opens logs for redis", p.url().includes("tab=logs") && p.url().includes("service=redis") && await p.$(".logs__chip.active:has-text('redis')") !== null, p.url());
  // download
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("button[aria-label='Download shown lines']")]);
  check("download name", dl.suggestedFilename() === "nextcloud-redis-logs.txt", dl.suggestedFilename());
  // exited stack system line
  await p.goto("http://localhost:5001/compose/paperless?tab=logs"); await p.waitForSelector(".logs__line"); await p.waitForTimeout(800);
  const sys = await p.$$eval(".logs__text--system", els => els.map(e => e.textContent));
  check("compose's own line as system line", sys.includes("paperless-1 exited with code 137"), sys);
  // phone
  const m = await login({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, "/compose/nextcloud?tab=logs");
  await m.waitForSelector(".logs__line"); await m.waitForTimeout(1500);
  check("phone: no horizontal page scroll", !(await m.evaluate(() => document.documentElement.scrollWidth > innerWidth)), null);
  await m.screenshot({ path: "shots8/phone.png" });
  check("no page errors", errors.length === 0, errors);
  console.log(fails ? fails + " FAILED" : "ALL PASS"); await b.close();
})();
