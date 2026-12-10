// Container health on the home dashboard: healthcheck states, containers
// that keep restarting (die events of the last hour, from the container's
// creation on), containers near their memory limit; German, phone.
const { chromium } = require("playwright");
let fails = 0;
const check = (n, ok, x) => { console.log((ok ? "ok   " : "FAIL ") + n + (ok ? "" : "  -> " + JSON.stringify(x))); if (!ok) fails++; };
const S = process.env.E2E_WORK;
const BASE = "http://localhost:5001";

(async () => {
  const b = await chromium.launch(); const errors = [];
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 } });
  const p = await ctx.newPage();
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", m => m.type() === "error" && (m.location().url ?? "").startsWith(BASE) && errors.push(`${m.text()} ${m.location().url}`));
  await p.goto(BASE + "/");
  await p.fill("#floatingInput", "admin"); await p.fill("#floatingPassword", "Sh0tsPassw0rd!x"); await p.click("button[type=submit]");
  await p.waitForSelector(".rail__item", { timeout: 15000 });
  const agent = (...args) => p.evaluate(a => new Promise(r => document.querySelector("#app")._vnode.component.proxy.emitAgent("", ...a, r)), args);

  // ---- API
  const r = await agent("containerHealth");
  check("report", r.ok && Array.isArray(r.report.containers), r);
  const by = Object.fromEntries((r.report?.containers ?? []).map(c => [ c.name, c ]));
  check("only containers meant to run", !by["paperless-paperless-1"] && Object.keys(by).length === 8, Object.keys(by));
  check("healthcheck counts", JSON.stringify(r.report.healthchecks) === JSON.stringify({ healthy: 1, unhealthy: 1, starting: 0, none: 6 }), r.report.healthchecks);
  const db = by["nextcloud-db-1"];
  check("unhealthy, with the last output and streak", db?.issues.join() === "unhealthy" && /mysqladmin: connect/.test(db.healthOutput) && db.failingStreak === 6, db);
  const worker = by["jellyfin-worker-1"];
  check("keeps restarting: 4 in the last hour", worker?.issues.join() === "restarts" && worker.restartsLastHour === 4, worker);
  check("stops before a redeploy don't count", by["demo-web-1"]?.restartsLastHour === 0 && by["demo-web-1"].issues.length === 0, by["demo-web-1"]);
  check("one restart is not a problem", by["nextcloud-app-1"]?.restartsLastHour === 1 && by["nextcloud-app-1"].issues.length === 0, by["nextcloud-app-1"]);
  const redis = by["nextcloud-redis-1"];
  check("near its memory limit", redis?.issues.join() === "memory" && redis.memoryLimit === 13631488 && redis.memoryBytes > 0.9 * 13631488, redis);
  check("far from its limit: fine", by["jellyfin-jellyfin-1"]?.memoryLimit > 0 && by["jellyfin-jellyfin-1"].issues.length === 0, by["jellyfin-jellyfin-1"]);
  check("no limit: not checked", by["nextcloud-app-1"].memoryLimit === 0);
  check("thresholds", r.report.thresholds.restarts === 3 && r.report.thresholds.memory === 0.9, r.report.thresholds);
  check("problems first", r.report.containers.slice(0, 3).every(c => c.issues.length > 0), r.report.containers.map(c => c.name));

  // ---- Dashboard
  await p.goto(BASE + "/");
  await p.waitForSelector(".health__item", { timeout: 15000 });
  const card = p.locator(".health");
  check("card title and count", /Container health/.test(await card.locator("h2").innerText()) && /3 containers with a problem/.test(await card.locator(".health__issues").innerText()));
  const rows = await p.locator(".health__item").evaluateAll(xs => xs.map(x => x.dataset.container));
  check("three containers", rows.sort().join() === "jellyfin-worker-1,nextcloud-db-1,nextcloud-redis-1", rows);
  const dbRow = await p.innerText(".health__item[data-container='nextcloud-db-1']");
  check("unhealthy row: streak and output", /Healthcheck fails, 6 times in a row/.test(dbRow) && /mysqladmin: connect/.test(dbRow), dbRow);
  check("restart row", /Restarted 4 times in the last hour/.test(await p.innerText(".health__item[data-container='jellyfin-worker-1']")));
  const redisRow = await p.innerText(".health__item[data-container='nextcloud-redis-1']");
  check("memory row with meter", /Uses 12\.6 MB of its 13\.6 MB memory limit \(92 %\)/.test(redisRow) && await p.locator(".health__item[data-container='nextcloud-redis-1'] .health__meter").count() === 1, redisRow);
  const legend = await p.innerText(".health__legend");
  check("healthcheck legend", /1\s*healthy/.test(legend) && /1\s*unhealthy/.test(legend) && /6\s*without healthcheck/.test(legend) && !/starting/.test(legend), legend);
  check("rules named", /3 or more restarts in the last hour, 90 % or more/.test(await p.innerText(".health__rules")));
  check("stack link", await p.getAttribute(".health__item[data-container='nextcloud-db-1'] .health__stack", "href") === "/compose/nextcloud");
  check("next to needs attention, in the left column", await p.evaluate(() => {
    const col = document.querySelector(".health").parentElement; return col.classList.contains("home__col") && col === document.querySelector(".attention, .attention__empty")?.closest(".home__col");
  }));
  await p.screenshot({ path: S + "/health-dashboard.png", fullPage: true });
  await p.click(".health__item[data-container='jellyfin-worker-1'] .health__logs");
  await p.waitForURL(/\/compose\/jellyfin\?tab=logs/, { timeout: 5000 }).catch(() => {});
  check("logs button opens the stack's logs", /\/compose\/jellyfin\?tab=logs/.test(p.url()), p.url());

  // German
  await p.evaluate(() => localStorage.setItem("locale", "de"));
  await p.goto(BASE + "/");
  await p.waitForSelector(".health__item", { timeout: 15000 });
  const de = await p.innerText(".health");
  check("German", /Container-Gesundheit/.test(de) && /3 Container mit Problemen/.test(de) && /In der letzten Stunde 4-mal neu gestartet/.test(de) && /ohne Healthcheck/.test(de) && /Speichergrenze/.test(de), de.slice(0, 400));
  await p.evaluate(() => localStorage.setItem("locale", "en"));

  // Phone
  const m = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, storageState: await ctx.storageState() })).newPage();
  m.on("pageerror", e => errors.push(e.message));
  await m.goto(BASE + "/");
  await m.waitForSelector(".health__item", { timeout: 15000 });
  check("phone: rows shown", await m.locator(".health__item").count() === 3);
  check("phone: no sideways scroll", await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await m.locator(".health").screenshot({ path: S + "/health-phone.png" });

  check("no page errors", errors.length === 0, errors);
  console.log(`health: fails=${fails}`); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
