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
  const p = await login({ viewport: { width: 1440, height: 1000 } }, "/images");
  await p.waitForSelector(".images-table tbody tr"); await p.waitForTimeout(400);
  const rows = () => p.locator(".images-table tbody tr");
  const tile = (i) => p.locator(".tile").nth(i);
  check("12 images", await rows().count() === 12, await rows().count());
  check("tiles: all 12 · 6.73 GB", (await tile(0).innerText()).replace(/\s+/g, " ").includes("12 6.73 GB"), await tile(0).innerText());
  check("rail item active", await p.locator(".rail__item.active[href='/images']").count() === 1, null);
  check("breadcrumb", (await p.locator(".topbar").innerText()).includes("Images"), null);
  check("two tags on one row", (await rows().filter({ hasText: "7-alpine" }).innerText()).includes("latest"), null);
  check("stack link", await rows().filter({ hasText: "mariadb" }).locator("a[href='/compose/nextcloud']").count() === 1, null);
  check("stopped user: hollow dot", await rows().filter({ hasText: "paperless" }).locator(".image-users__dot--running").count() === 0, null);
  check("non-compose container by name", (await rows().filter({ hasText: "portainer-ce" }).innerText()).includes("portainer"), null);
  check("no remove button for used images", await rows().filter({ hasText: "mariadb" }).locator("button").count() === 0, null);
  // filters
  await tile(2).click();
  check("unused filter: 4", await rows().count() === 4, await rows().count());
  await tile(3).click();
  check("dangling filter: 2", await rows().count() === 2, null);
  await tile(3).click();
  check("click again: back to all", await rows().count() === 12, null);
  // sort by size
  await p.click("button:has-text('Size')");
  check("sort by size, largest first", (await rows().first().innerText()).includes("jellyfin"), await rows().first().innerText());
  check("aria-sort", await p.locator("th[aria-sort=descending]").innerText().then(t => t.includes("Size")), null);
  // search
  await p.fill(".images-toolbar__search input", "nextcloud");
  check("search by name and stack", await rows().count() === 4, await rows().count());
  await p.fill(".images-toolbar__search input", "");
  // remove one
  await rows().filter({ hasText: "postgres" }).locator("button").click();
  check("remove dialog says freed size", (await p.locator(".modal").innerText()).includes("412 MB"), null);
  await p.click(".modal .btn-danger");
  await p.waitForFunction(() => document.querySelectorAll(".images-table tbody tr").length === 11);
  check("removed: 11 left", true, null);
  // prune dangling
  await p.click("button:has-text('Clean up')");
  await p.click(".dropdown-item:has-text('Remove dangling')");
  const pm = await p.locator(".modal").innerText();
  check("prune confirm: count + size + list", pm.includes("2 images") && pm.includes("534 MB") && pm.includes("jjj0"), pm);
  await p.click(".modal .btn-danger");
  await p.waitForSelector(".Vue-Toastification__toast:has-text(\"Removed unused\")", { timeout: 8000 });
  const toast = await p.locator(".Vue-Toastification__toast:has-text(\"Removed unused\")").innerText();
  check("toast: freed 534 MB", toast.includes("534 MB"), toast);
  await p.waitForFunction(() => document.querySelectorAll(".images-table tbody tr").length === 9);
  check("dangling gone", true, null);
  // update check
  await p.click("button:has-text('Check now')");
  await p.waitForFunction(() => document.querySelectorAll(".image-badge--update").length > 0, null, { timeout: 30000 });
  check("update badge after check", (await rows().filter({ has: p.locator(".image-badge--update") }).innerText()).includes("jellyfin"), null);
  check("updates tile counts it", (await tile(4).innerText()).replace(/\s+/g, " ").includes("1 1 stack"), await tile(4).innerText());
  await p.screenshot({ path: "img-after.png" });
  // palette
  await p.keyboard.press("Control+k"); await p.keyboard.type("images"); await p.waitForTimeout(300);
  check("palette has Images", (await p.locator("[role=option]").first().innerText()).includes("Images"), null);
  await p.keyboard.press("Escape");
  // phone
  const m = await login({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, "/images");
  await m.waitForSelector(".image-card"); await m.waitForTimeout(400);
  check("phone: bottom nav has Images", await m.locator(".bottom-nav a[href='/images']").count() === 1, null);
  check("phone: no horizontal scroll", await m.evaluate(() => document.documentElement.scrollWidth <= 390 && innerWidth === 390), null);
  await m.screenshot({ path: "img-mob.png" });
  check("no page errors", errors.length === 0, errors);
  console.log(fails ? fails + " FAILED" : "ALL PASS");
  await b.close();
})();
