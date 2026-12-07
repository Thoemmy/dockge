const { chromium } = require("playwright");
const fs = require("fs");
let fails = 0;
const check = (n, ok, x) => { console.log((ok ? "ok   " : "FAIL ") + n + (ok ? "" : "  -> " + JSON.stringify(x))); if (!ok) fails++; };
const CF = process.env.E2E_WORK + "/dk-stacks/demo/compose.yaml"; const orig = fs.readFileSync(CF, "utf-8");
const ENV = process.env.E2E_WORK + "/dk-stacks/demo/.env"; const origEnv = fs.existsSync(ENV) ? fs.readFileSync(ENV, "utf-8") : null;
process.on("exit", () => { fs.writeFileSync(CF, orig); if (origEnv === null) { fs.rmSync(ENV, { force: true }); } else { fs.writeFileSync(ENV, origEnv); } });
(async () => {
  const b = await chromium.launch(); const errors = [];
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, permissions: [ "clipboard-read", "clipboard-write" ] });
  const p = await ctx.newPage();
  p.on("pageerror", e => errors.push(e.message)); p.on("dialog", d => d.accept());
  await p.goto("http://localhost:5001/compose/demo");
  await p.fill("#floatingInput", "admin"); await p.fill("#floatingPassword", "Sh0tsPassw0rd!x"); await p.click("button[type=submit]");
  await p.waitForTimeout(2500);

  // 1. invalid compose file: containers still show their real status
  fs.writeFileSync(CF, orig.replace("      - 8080:80\n", "      - 8080:80\n    volumes:\n      - ./data:/data\n      - /opt/stack/web/data:/data2\nvolumes:\n  ./data: {}\n  /opt/stack/web/data: {}\n"));
  await p.reload(); await p.waitForTimeout(7000);
  const row = await p.locator("#stack-panel-overview tbody tr").first().innerText().catch(() => "");
  check("status from labels when compose is invalid", !row.includes("not created") && /running|active|aktiv/i.test(row), row);

  // 2. picker cleans the invalid declarations when a mount is removed
  await p.click(".stack-toolbar >> text=Edit"); await p.waitForTimeout(800);
  await p.click(".volume-picker__item >> nth=1 >> button[aria-label^='Remove']"); await p.waitForTimeout(300);
  let yaml = await p.evaluate(() => document.querySelector(".cm-content").innerText);
  check("invalid top-level volumes removed", !yaml.includes("/opt/stack/web/data") && !/^volumes:/m.test(yaml), yaml);
  check("bind ./data kept", yaml.includes("- ./data:/data"));
  // a path typed with "Named volume" selected becomes a host folder
  await p.click(".volume-picker button:has-text('Add storage')");
  check("starts as named volume", (await p.locator(".mount-form .segmented__item.active").innerText()).includes("Named volume"));
  await p.fill(".mount-form input[list]", "/srv/web/logs");
  check("switches to host folder", (await p.locator(".mount-form .segmented__item.active").innerText()).includes("Host folder"));
  check("absolute path hint", (await p.innerText(".mount-form")).includes("owned by root"));
  await p.fill(".mount-form input[placeholder='/data']", "/logs"); await p.click(".mount-form button:has-text('Save')"); await p.waitForTimeout(300);
  yaml = await p.evaluate(() => document.querySelector(".cm-content").innerText);
  check("no top-level declaration for a path", yaml.includes("- /srv/web/logs:/logs") && !/^volumes:/m.test(yaml), yaml);
  // a named volume that is removed again leaves no declaration
  await p.click(".volume-picker button:has-text('Add storage')");
  await p.fill(".mount-form input[list]", "webcache"); await p.fill(".mount-form input[placeholder='/data']", "/cache"); await p.click(".mount-form button:has-text('Save')"); await p.waitForTimeout(300);
  yaml = await p.evaluate(() => document.querySelector(".cm-content").innerText);
  check("named volume declared", /^volumes:\n  webcache: \{\}/m.test(yaml), yaml);
  await p.click(".volume-picker__item >> nth=2 >> button[aria-label^='Remove']"); await p.waitForTimeout(300);
  yaml = await p.evaluate(() => document.querySelector(".cm-content").innerText);
  check("unused declaration removed", !yaml.includes("webcache"), yaml);
  await p.click(".stack-toolbar >> text=Discard"); await p.waitForTimeout(800);

  // 3. .env: saved, and read-only outside edit mode (also paste)
  fs.writeFileSync(CF, orig);
  await p.reload(); await p.waitForTimeout(2500);
  await p.click(".stack-toolbar >> text=Edit"); await p.waitForTimeout(800);
  await p.click(".editor-file__tabs >> text=.env").catch(async () => p.click("text=.env >> nth=0"));
  await p.waitForTimeout(300);
  await p.click("#editor-file-env .cm-content"); await p.keyboard.type("SAVED_VAR=42");
  await p.click(".stack-toolbar >> text=Save draft").catch(() => p.click("button:has-text('Save')"));
  await p.waitForTimeout(1500);
  check(".env written", fs.existsSync(ENV) && fs.readFileSync(ENV, "utf-8").includes("SAVED_VAR=42"), fs.existsSync(ENV) && fs.readFileSync(ENV, "utf-8"));
  await p.goto("http://localhost:5001/compose/demo?tab=env"); await p.waitForTimeout(2500);
  const before = await p.innerText("section[aria-labelledby=stack-file-env] .cm-content");
  check(".env shown after reload", before.includes("SAVED_VAR=42"), before);
  await p.evaluate(() => navigator.clipboard.writeText("PASTED=1"));
  await p.click("section[aria-labelledby=stack-file-env] .cm-content"); await p.keyboard.press("Control+V"); await p.waitForTimeout(300);
  check("paste ignored outside edit mode", !(await p.innerText("section[aria-labelledby=stack-file-env] .cm-content")).includes("PASTED"));
  check("no errors", errors.length === 0, errors);
  await b.close(); console.log(fails ? fails + " FAILED" : "ALL OK"); process.exit(fails ? 1 : 0);
})();
