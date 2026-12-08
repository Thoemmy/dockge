// Image page: /images/:id with overview, layers, vulnerabilities and
// packages; reached from the Images list and from the findings dialog
const { chromium, devices } = require("playwright");
let fails = 0;
const check = (n, ok, x) => { console.log((ok ? "ok   " : "FAIL ") + n + (ok ? "" : "  -> " + JSON.stringify(x))); if (!ok) fails++; };
const S = process.env.E2E_WORK;
const BASE = "http://localhost:5001";

(async () => {
  const b = await chromium.launch(); const errors = []; global.pageErrors = errors;
  const login = async (opts, url) => { const ctx = await b.newContext({ acceptDownloads: true, ...opts }); const p = await ctx.newPage();
    p.on("pageerror", e => errors.push(e.message));
    p.on("console", m => m.type() === "error" && (m.location().url ?? "").startsWith(BASE) && errors.push(`${m.text()} ${m.location().url}`));
    await p.goto(BASE + url);
    await p.fill("#floatingInput", "admin"); await p.fill("#floatingPassword", "Sh0tsPassw0rd!x"); await p.click("button[type=submit]");
    return p; };
  const agent = (p, ...args) => p.evaluate(a => new Promise(r => document.querySelector("#app")._vnode.component.proxy.emitAgent("", ...a, r)), args);
  const waitIdle = async (p, ms = 60000) => { const end = Date.now() + ms; while (Date.now() < end) { const s = (await agent(p, "scanStatus")).status; if (!s.scanning && s.queued.length === 0) return true; await p.waitForTimeout(500); } return false; };

  // An unused older nextcloud of its own, so the versions card doesn't depend on earlier suites (put back at the end)
  const IMAGES = S + "/images.jsonl"; const imagesBefore = require("fs").readFileSync(IMAGES, "utf-8");
  require("fs").appendFileSync(IMAGES, '{"ID":"sha256:old7","Repository":"nextcloud","Tag":"27-apache","Size":"1.1GB","CreatedAt":"2026-09-01 10:00:00 +0100 CET"}\n');
  const p = await login({ viewport: { width: 1440, height: 1000 } }, "/images");
  await p.waitForSelector(".images-table", { timeout: 15000 }); await p.waitForTimeout(600);
  await agent(p, "setScanSetting", "enabled", false);

  // Backend
  const d = await agent(p, "imageDetails", "sha256:aaa1");
  check("details: ok", d.ok && d.image.id === "sha256:aaa1", d);
  check("details: inspect fields", d.image.tags.includes("nextcloud:29-apache") && d.image.architecture === "amd64" && d.image.ports.includes("80/tcp") && d.image.layerCount === 3, d.image);
  check("details: history base first, steps cleaned", d.image.layers.length === 7 && d.image.layers[0].createdBy.startsWith("ADD file:") && d.image.layers[2].createdBy.startsWith("RUN apt-get"), d.image.layers.map(l => l.createdBy));
  check("details: layer sizes", d.image.layers[2].sizeBytes > 500e6 && d.image.layers[1].sizeBytes === 0, d.image.layers.map(l => l.sizeBytes));
  check("details: users", d.image.users.length > 0, d.image.users);
  const L = n => "sha256:" + String(n).repeat(64);
  check("details: build steps matched to file layers", JSON.stringify(d.image.layers.map(l => l.diffId)) === JSON.stringify([ L(1), "", L(2), "", L(3), "", "" ]), d.image.layers.map(l => l.diffId.slice(0, 9)));
  check("details: unknown image", !(await agent(p, "imageDetails", "sha256:nope")).ok);
  check("details: bad id refused", !(await agent(p, "imageDetails", "../etc")).ok);

  // From the Images list
  await p.waitForSelector(".images-table tbody tr");
  if (await p.locator(".images-group:has-text('nextcloud')").count() > 0) await p.locator(".images-group:has-text('nextcloud') .images-group__toggle").click();
  await p.locator(".images-table tbody tr:has-text('29-apache') .image-name__link").first().click();
  await p.waitForSelector(".image-facts", { timeout: 10000 }); await p.waitForTimeout(500);
  check("list link opens the page", p.url().includes("/images/sha256%3Aaaa1") || p.url().includes("/images/sha256:aaa1"), p.url());
  check("title: first tag", (await p.innerText(".image-page__title")) === "nextcloud:28-apache" || (await p.innerText(".image-page__title")).startsWith("nextcloud:"), await p.innerText(".image-page__title"));
  check("cards: update, vulnerabilities, origin, used by", await p.locator("#image-update").count() === 1 && await p.locator("#image-vulns").count() === 1 && await p.locator("#image-origin").count() === 1 && await p.locator("#image-users").count() === 1);
  check("cards: scans and signatures off as dashed cards with a link", (await p.innerText("#image-vulns")).includes("Turn on in the settings") && (await p.innerText("#image-origin")).includes("Turn on in the settings")
    && await p.locator("#image-vulns.status-card--off, #image-origin.status-card--off").count() === 2);
  check("breadcrumb: the tag, not the ID", (await p.innerText(".topbar__crumbs")).includes("nextcloud:29-apache") && !(await p.innerText(".topbar__crumbs")).includes("aaa1"), await p.innerText(".topbar__crumbs"));
  check("header: tags, size, platform", (await p.innerText(".image-page__facts")).includes("29-apache") && (await p.innerText(".image-page__facts")).includes("linux/amd64"), await p.innerText(".image-page__facts"));
  const versions = await p.innerText("#image-versions");
  check("versions: the nextcloud versions, this one marked, an older one unused", versions.includes("29-apache") && versions.includes("this one") && versions.includes("27-apache") && versions.includes("Not used"), versions);
  check("details from the OCI labels: source link", (await p.getAttribute(".image-details__source", "href")) === "https://example.com/app");
  check("used by: running count", (await p.innerText("#image-users")).includes("1 of 1 running"), await p.innerText("#image-users"));
  for (const fold of await p.locator(".image-fold summary").all()) await fold.click();
  const facts = await p.innerText("#image-panel-overview");
  check("overview: id, size, platform", facts.includes("sha256:aaa1") && facts.includes("linux/amd64") && /1\.\d+ GB|1\.\d+ GiB|GB/.test(facts), facts.slice(0, 400));
  check("overview: config", facts.includes("/entrypoint.sh apache2-foreground") && facts.includes("www-data") && facts.includes("80/tcp") && facts.includes("APP_HOME"), facts);
  check("overview: used by with stack link", await p.locator(".image-users li").count() > 0 && await p.locator(".image-users__stack").count() > 0);
  check("breadcrumb: Images › image", (await p.innerText("body")).includes("Images"));
  check("no scan button while scans are off", await p.locator("#image-scan").count() === 0);
  await p.screenshot({ path: S + "/imagedetail-overview.png", fullPage: true });

  // Layers
  await p.click("#image-tab-layers"); await p.waitForSelector(".image-layer");
  check("layers: all steps", await p.locator(".image-layer").count() === 7);
  check("layers: tab in the address", p.url().includes("tab=layers"));
  check("layers: base first", (await p.locator(".image-layer__step").first().innerText()).startsWith("ADD file:"));
  check("layers: size hint", (await p.innerText(".image-layers__hint")).includes("compressed download size"));
  check("layers: unknown step named", (await p.innerText("#image-panel-layers")).includes("(no build step recorded)"));
  await p.check(".image-layers__toggle input"); await p.waitForTimeout(200);
  check("layers: only with files", await p.locator(".image-layer").count() === 3);
  await p.uncheck(".image-layers__toggle input");
  await p.screenshot({ path: S + "/imagedetail-layers.png", fullPage: true });

  // Vulnerabilities with scans off
  // (an earlier suite may have scanned it already: then the stored scan shows)
  const stored = (await agent(p, "imageScan", "sha256:aaa1")).scan;
  await p.click("#image-tab-vulns"); await p.waitForSelector(stored ? ".scan-finding" : ".image-noscan");
  check("scans off: hint and link, or the stored scan", stored ? true : (await p.innerText(".image-noscan")).includes("Turn on vulnerability scans") && await p.locator(".image-noscan a").count() === 1);

  // Scan from the page
  await agent(p, "setScanSetting", "enabled", true);
  await p.reload(); await p.waitForSelector("#image-scan", { timeout: 10000 }); await p.waitForTimeout(400);
  await p.click("#image-scan");
  check("scan finishes", await waitIdle(p));
  await p.waitForSelector(".scan-finding", { timeout: 15000 });
  check("vulns: findings shown", await p.locator(".scan-finding").count() > 0);
  check("vulns: badges in the summary", await p.locator(".image-scan__summary .vuln-badges").count() > 0);
  await p.fill(".scan-search", "nothing-like-this"); await p.waitForTimeout(200);
  check("vulns: search filters", await p.locator(".scan-finding").count() === 0);
  await p.fill(".scan-search", "");
  await p.screenshot({ path: S + "/imagedetail-vulns.png" });

  // Sources and layers
  const chips = await p.locator(".scan-source").allInnerTexts();
  check("sources: base OS first, then npm", chips[0].includes("All · 300") && chips[1].includes("Debian 12.8") && chips[1].includes("base image") && chips[1].includes("270") && chips[2].includes("npm · 30"), chips);
  await p.click(".scan-source:has-text('npm')"); await p.waitForTimeout(200);
  check("sources: npm only", await p.locator(".scan-finding").count() === 30 && (await p.locator(".scan-finding .scan-source-tag").first().innerText()) === "npm");
  check("finding names its layer", (await p.locator(".scan-finding .scan-layer-link").first().innerText()) === "Layer 5");
  await p.locator(".scan-finding .scan-layer-link").first().click(); await p.waitForSelector(".image-layer--highlight");
  check("layer link: Layers tab selected", (await p.getAttribute("#image-tab-layers", "aria-selected")) === "true" && (await p.getAttribute("#image-tab-vulns", "aria-selected")) === "false", [ await p.getAttribute("#image-tab-layers", "aria-selected"), await p.getAttribute("#image-tab-vulns", "aria-selected") ]);
  check("layer link opens the build step", p.url().includes("tab=layers") && (await p.innerText(".image-layer--highlight")).includes("COPY entrypoint.sh"));
  const vulnButtons = await p.locator(".image-layer__vulns").allInnerTexts();
  check("layers: findings per layer", vulnButtons.length === 3 && vulnButtons.some(t => t.includes("30 vulnerabilities") && t.includes("npm")) && vulnButtons.some(t => t.includes("Debian")), vulnButtons);
  check("layers: no findings on config steps", await p.locator(".image-layer--empty .image-layer__vulns").count() === 0);
  check("layers tab looks selected", await p.evaluate(() => document.querySelector("#image-tab-layers").classList.contains("active") && !document.querySelector("#image-tab-vulns").classList.contains("active")));
  await p.mouse.move(5, 500);
  await p.screenshot({ path: S + "/imagedetail-layer-findings.png", fullPage: true });
  await p.locator(".image-layer[data-layer='5'] .image-layer__vulns").click(); await p.waitForSelector(".scan-finding");
  check("layer findings: filtered", (await p.innerText(".scan-sources")).includes("Only layer 5") && await p.locator(".scan-finding").count() === 30);
  await p.click(".scan-source--layer"); await p.waitForTimeout(200);
  check("layer filter cleared", !(await p.innerText(".scan-sources")).includes("Only layer") && await p.locator(".scan-finding").count() === 200);

  // Packages and SBOM
  await p.click("#image-tab-packages"); await p.waitForSelector(".scan-package", { timeout: 10000 });
  check("packages: listed", await p.locator(".scan-package").count() > 0);
  await p.click(".sbom-menu__menu button");
  const [ dl ] = await Promise.all([ p.waitForEvent("download", { timeout: 20000 }), p.click(".sbom-cyclonedx") ]);
  check("SBOM download from the page", /\.cdx\.json$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  await p.screenshot({ path: S + "/imagedetail-packages.png", fullPage: true });

  // The overview after the scan: tiles, fixable, packages card
  await p.click("#image-tab-overview"); await p.waitForSelector("#image-vulns .sev-tile");
  const vc = await p.innerText("#image-vulns");
  check("vulns card: tiles and fixable", await p.locator("#image-vulns .sev-tile").count() === 5 && vc.includes("fixable") && vc.includes("All findings"), vc);
  check("packages card: SBOM menu", await p.locator("#image-packages .sbom-menu").count() === 1);
  await p.screenshot({ path: S + "/imagedetail-overview-scanned.png", fullPage: true });
  await p.click("#image-vulns .image-vulns__all"); await p.waitForSelector(".scan-finding");
  check("vulns card link opens the tab", p.url().includes("tab=vulns"));

  // Remove an unused version from its own page
  await p.goto(BASE + "/images/" + encodeURIComponent("sha256:aaa1")); await p.waitForSelector("#image-versions");
  await p.locator("#image-versions a", { hasText: "27-apache" }).click(); await p.waitForSelector(".image-page__title:has-text('27-apache')");
  check("versions: link opens the other version", (await p.innerText(".image-page__title")).includes("27-apache"));
  await p.click(".image-page__more button"); await p.click(".image-page__remove");
  await p.click(".dk-modal .btn-danger"); await p.waitForURL(/\/images(\?|$)/, { timeout: 10000 });
  await p.waitForSelector(".images-table tbody tr"); await p.waitForTimeout(500);
  check("remove: back on the list, version gone", await p.locator(".images-table tbody tr:has-text('27-apache')").count() === 0);
  require("fs").writeFileSync(IMAGES, imagesBefore);

  // A failing scan
  await p.goto(BASE + "/images/" + encodeURIComponent("sha256:fff6") + "?tab=vulns"); await p.waitForSelector("#image-scan", { timeout: 10000 });
  await p.click("#image-scan"); await waitIdle(p); await p.waitForTimeout(3500);
  check("failed scan: reason shown", (await p.innerText(".image-noscan")).includes("no space left"), await p.innerText(".image-noscan"));

  // Unknown image
  await p.goto(BASE + "/images/" + encodeURIComponent("sha256:gone")); await p.waitForTimeout(1500);
  check("unknown image: message", (await p.innerText(".image-page")).includes("doesn't exist"));

  // From the findings dialog
  await agent(p, "scanImages", [ "sha256:ddd4" ]); await waitIdle(p);
  await p.goto(BASE + "/images"); await p.waitForSelector(".images-table"); await p.waitForTimeout(800);
  await p.locator(".images-table tbody tr:has-text('localhost:5055/nginx') .scan-cell__open").click(); await p.waitForSelector(".scan-finding");
  await p.click(".scan-dialog__details"); await p.waitForSelector(".image-facts", { timeout: 10000 });
  check("dialog link opens the page, dialog closed", p.url().includes("ddd4") && await p.locator(".modal.show, .modal:visible").count() === 0, p.url());

  // German
  await p.evaluate(() => { localStorage.locale = "de"; }); await p.goto(BASE + "/images/" + encodeURIComponent("sha256:aaa1") + "?tab=layers"); await p.waitForSelector(".image-layer"); await p.waitForTimeout(500);
  check("german", (await p.innerText("#image-panel-layers")).includes("Nur Layer mit Dateien") && (await p.innerText(".image-layers__hint")).includes("komprimierte Download-Größe") && (await p.innerText("[role=tablist]")).includes("Übersicht"), await p.innerText("[role=tablist]"));
  await p.evaluate(() => { localStorage.locale = "en"; });

  // Phone
  const m = await login({ ...devices["iPhone 13"] }, "/images/" + encodeURIComponent("sha256:aaa1"));
  await m.waitForSelector(".image-facts", { timeout: 15000 }); await m.waitForTimeout(800);
  check("phone: back link", await m.locator(".image-page__back").count() === 1);
  check("phone: no sideways scroll", !(await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
  await m.screenshot({ path: S + "/imagedetail-phone.png", fullPage: true });
  await m.goto(BASE + "/images/" + encodeURIComponent("sha256:aaa1") + "?tab=layers"); await m.waitForSelector(".image-layer"); await m.waitForTimeout(500);
  check("phone layers: no sideways scroll", !(await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)));
  await m.screenshot({ path: S + "/imagedetail-phone-layers.png", fullPage: true });

  await agent(p, "setScanSetting", "enabled", false);
  check("no page errors", errors.length === 0, errors.slice(0, 3));
  await b.close();
  console.log(fails ? `${fails} FAILED` : "PASS all");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log("FAIL crashed", e.message, JSON.stringify((global.pageErrors ?? []).slice(0, 3))); process.exit(1); });
