// The activity log page: every entry, grouped by day, filters by kind and
// stack kept in the address, "load more", the links to it, German and phone.
const path = require("path");
const { chromium } = require("playwright");
let fails = 0;
const check = (n, ok, x) => { console.log((ok ? "ok   " : "FAIL ") + n + (ok ? "" : "  -> " + JSON.stringify(x))); if (!ok) fails++; };
const S = process.env.E2E_WORK;
const BASE = "http://localhost:5001";

(async () => {
  const b = await chromium.launch(); const errors = [];
  const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } });
  const p = await ctx.newPage();
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", m => m.type() === "error" && (m.location().url ?? "").startsWith(BASE) && errors.push(`${m.text()} ${m.location().url}`));
  await p.goto(BASE + "/");
  await p.fill("#floatingInput", "admin"); await p.fill("#floatingPassword", "Sh0tsPassw0rd!x"); await p.click("button[type=submit]");
  await p.waitForSelector(".home__activity-all", { timeout: 15000 });
  const agent = (...args) => p.evaluate(a => new Promise(r => document.querySelector("#app")._vnode.component.proxy.emitAgent("", ...a, r)), args);

  // Enough entries for more than one page
  for (let i = 0; i < 30; i++) { await agent("startStack", "demo"); await agent("stopStack", "demo"); }

  // The API
  let r = await agent("activityPage", {});
  check("api: a page of 50, more to come", r.ok && r.entries.length === 50 && r.hasMore === true, { n: r.entries?.length, more: r.hasMore });
  check("api: newest first", r.entries.every((e, i) => i === 0 || r.entries[i - 1].id > e.id));
  check("api: stacks listed", Array.isArray(r.stacks) && r.stacks.includes("demo"), r.stacks);
  const next = await agent("activityPage", { before: r.entries[49].id, limit: 10 });
  check("api: next page is older", next.ok && next.entries.length === 10 && next.entries[0].id < r.entries[49].id);
  r = await agent("activityPage", { stack: "demo", category: "stack", limit: 200 });
  check("api: filtered by stack and kind", r.ok && r.entries.length >= 60 && r.entries.every(e => e.stack === "demo" && !/^(git|job|enforce)_|^exited$/.test(e.action)), r.entries?.slice(0, 3));
  r = await agent("activityPage", { category: "enforcement", stack: "demo" });
  check("api: kind filter", r.ok && r.entries.every(e => e.action.startsWith("enforce_")), r.entries?.slice(0, 3));
  const big = await agent("activityPage", { limit: 9999 });
  const odd = await agent("activityPage", { category: "nope", before: -3 });
  check("api: bad input cleaned", big.ok && big.entries.length <= 200 && odd.ok && odd.entries.length === 50, { big: big.entries?.length, odd: odd.entries?.length });

  // The dashboard link and the rail
  await p.click(".home__activity-all");
  await p.waitForSelector(".activity-page .activity__row", { timeout: 10000 });
  check("dashboard link opens the page", new URL(p.url()).pathname === "/activity");
  check("top bar title", (await p.innerText(".topbar__crumbs")).includes("Activity log"));
  check("in the rail", await p.locator("a[href='/activity']").count() >= 1);
  check("grouped by day: today", (await p.locator(".activity-day").first().innerText()).toUpperCase().startsWith("TODAY"));
  check("a page of 50 shown", await p.locator(".activity__row").count() === 50);
  check("one host: no host filter", await p.locator("#activity-host").count() === 0);

  // Load more
  await p.click("#activity-more");
  await p.waitForFunction(() => document.querySelectorAll(".activity__row").length > 50, null, { timeout: 10000 }).catch(() => {});
  const shown = await p.locator(".activity__row").count();
  check("load more adds older entries", shown > 50, shown);
  const ids = await p.$$eval(".activity__time", els => els.map(e => e.getAttribute("datetime")));
  check("still newest first", ids.every((t, i) => i === 0 || ids[i - 1] >= t));
  await p.waitForTimeout(600); await p.screenshot({ path: path.join(S, "activity-page.png") });

  // Filters, in the address
  await p.selectOption("#activity-category", "stack");
  await p.waitForFunction(() => location.search.includes("kind=stack"), null, { timeout: 5000 }).catch(() => {});
  await p.selectOption("#activity-stack", "demo");
  await p.waitForFunction(() => location.search.includes("stack=demo"), null, { timeout: 5000 }).catch(() => {});
  await p.waitForTimeout(800);
  const rows = await p.$$eval(".activity__row", els => els.map(e => e.textContent.replace(/\s+/g, " ").trim()));
  check("filtered: only demo", rows.length > 0 && rows.every(t => t.includes("demo")), rows.slice(0, 5));
  check("filters in the address", /kind=stack/.test(p.url()) && /stack=demo/.test(p.url()), p.url());
  await p.reload(); await p.waitForSelector(".activity-page .activity__row", { timeout: 10000 });
  check("filters kept after reload", await p.inputValue("#activity-category") === "stack" && await p.inputValue("#activity-stack") === "demo");
  await p.goto(BASE + "/activity?kind=enforcement&stack=no-such-stack");
  await p.waitForSelector(".activity-page__empty", { timeout: 10000 });
  check("nothing matches", (await p.innerText(".activity-page__empty")).includes("Nothing matches"));

  // German
  await p.evaluate(() => localStorage.setItem("locale", "de"));
  await p.goto(BASE + "/activity");
  await p.waitForSelector(".activity-page .activity__row", { timeout: 10000 });
  const de = await p.innerText(".activity-page");
  check("German", de.includes("Aktivitätsprotokoll") && de.toUpperCase().includes("HEUTE") && de.includes("Ältere Einträge laden"), de.slice(0, 300));
  await p.evaluate(() => localStorage.setItem("locale", "en"));

  // Phone
  const m = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, storageState: await ctx.storageState() })).newPage();
  await m.goto(BASE + "/activity"); await m.waitForSelector(".activity-page .activity__row", { timeout: 10000 });
  check("phone: no sideways scroll", await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await m.waitForTimeout(600); await m.screenshot({ path: path.join(S, "activity-phone.png") });

  check("no page errors", errors.length === 0, errors);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "all passed");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
