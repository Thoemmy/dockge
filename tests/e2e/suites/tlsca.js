// Behind a proxy that inspects HTTPS: extra root certificates from
// NODE_EXTRA_CA_CERTS reach the Trivy containers (docker create, cp of the
// bundle, start -a, rm -f), the database source for Trivy, Trivy's
// certificate error spelled out with a hint; settings page, German.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
let fails = 0;
const check = (n, ok, x) => { console.log((ok ? "ok   " : "FAIL ") + n + (ok ? "" : "  -> " + JSON.stringify(x))); if (!ok) fails++; };
const S = process.env.E2E_WORK;
const BASE = "http://localhost:5001";
const read = f => { try { return fs.readFileSync(path.join(S, f), "utf-8"); } catch (e) { return ""; } };
const lines = f => read(f).trim().split("\n").filter(Boolean);

(async () => {
  const b = await chromium.launch(); const errors = [];
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
  p.on("pageerror", e => errors.push(e.message));
  p.on("console", m => m.type() === "error" && (m.location().url ?? "").startsWith(BASE) && errors.push(`${m.text()} ${m.location().url}`));
  await p.goto(BASE + "/");
  await p.fill("#floatingInput", "admin"); await p.fill("#floatingPassword", "Sh0tsPassw0rd!x"); await p.click("button[type=submit]");
  await p.waitForSelector(".rail__item", { timeout: 15000 });
  const agent = (...args) => p.evaluate(a => new Promise(r => document.querySelector("#app")._vnode.component.proxy.emitAgent("", ...a, r)), args);
  const status = async () => (await agent("scanStatus")).status;
  const waitIdle = async (ms = 60000) => { const end = Date.now() + ms; while (Date.now() < end) { const s = await status(); if (!s.scanning && s.queued.length === 0) return s; await p.waitForTimeout(500); } return null; };
  const scanOne = async id => { const before = lines("scan-calls.log").length; await agent("scanImages", [ id ]); await p.waitForTimeout(300); const s = await waitIdle(); return { s, call: lines("scan-calls.log").slice(before).pop() ?? "" }; };

  // ---- The certificates
  const wasOn = (await status()).settings.enabled;
  await agent("setScanSetting", "enabled", true);
  let s = await status();
  check("extra CA loaded", s.settings.extraCa?.path.endsWith("extra-ca.pem") && s.settings.extraCa.count === 1 && s.settings.extraCa.error === "", s.settings.extraCa);
  check("said so at start", /Trusting 1 extra CA certificate\(s\) from .*extra-ca\.pem/.test(read("server.log")));

  // ---- Database source
  let r = await agent("setScanSetting", "dbRepository", "--insecure");
  check("an option is no repository", !r.ok && r.msg === "scanInvalidDbRepository", r);
  r = await agent("setScanSetting", "dbRepository", " harbor.example/proxy/aquasec/trivy-db:2 , mirror.gcr.io/aquasec/trivy-db:2 ");
  check("several, trimmed", r.ok && r.status.settings.dbRepository === "harbor.example/proxy/aquasec/trivy-db:2,mirror.gcr.io/aquasec/trivy-db:2", r.status?.settings);
  r = await agent("setScanSetting", "javaDbRepository", "harbor.example/proxy/aquasec/trivy-java-db:1");
  check("Java database", r.ok && r.status.settings.javaDbRepository === "harbor.example/proxy/aquasec/trivy-java-db:1");

  // ---- A scan: through create, cp, start, rm, with the options
  const caBefore = lines("tool-ca.log").length;
  let { s: after, call } = await scanOne("sha256:ddd4");
  check("scan done", after && !after.errors["sha256:ddd4"], after?.errors);
  check("Trivy gets the database options", call.includes("--db-repository harbor.example/proxy/aquasec/trivy-db:2,mirror.gcr.io/aquasec/trivy-db:2") && call.includes("--java-db-repository harbor.example/proxy/aquasec/trivy-java-db:1"), call);
  check("Trivy gets SSL_CERT_FILE", call.includes("-e SSL_CERT_FILE=/kontama-ca.pem"), call);
  const ca = lines("tool-ca.log").slice(caBefore);
  const id = (ca.find(l => l.startsWith("create ")) ?? "").split(" ")[1];
  check("create, cp, start, rm of one container", !!id && [ "create", "cp", "start", "rm" ].every(step => ca.some(l => l.startsWith(`${step} ${id}`))) && !ca.some(l => l.includes("without CA")), ca);
  check("no --rm on create (removed afterwards)", !ca.find(l => l.startsWith("create "))?.includes("--rm"), ca[0]);
  // Only this scan's container: a background scan may still be running
  check("nothing left behind", !!id && !fs.readdirSync(path.join(S, "created")).some(f => f.startsWith(id)), fs.readdirSync(path.join(S, "created")));
  const bundle = read("dk-data/tool-ca-bundle.pem");
  const testCa = read("extra-ca.pem").trim();
  const count = (bundle.match(/BEGIN CERTIFICATE/g) ?? []).length;
  check("bundle: system certificates plus the extra one", bundle.includes(testCa) && count > 10, count);

  // ---- Trivy's certificate error, whole and with a hint
  await agent("setScanSetting", "dbRepository", "untrusted-mirror.example/trivy-db:2");
  ({ s: after } = await scanOne("sha256:ddd4"));
  const err = after?.errors["sha256:ddd4"] ?? "";
  check("the cause is shown, not only \"1 error occurred:\"", /1 error occurred: Get "https:\/\/untrusted-mirror\.example\/v2\/": tls: failed to verify certificate: x509: certificate signed by unknown authority/.test(err), err);
  check("with a hint to NODE_EXTRA_CA_CERTS", /a certificate in the chain isn't trusted.*NODE_EXTRA_CA_CERTS/.test(err), err);
  check("no FATAL prefix", !/FATAL|Fatal error/.test(err), err);
  check("server log has the cause", /Scan of .* failed: .*x509: certificate signed by unknown authority/.test(read("server.log")));

  // ---- Default again
  r = await agent("setScanSetting", "dbRepository", "");
  check("cleared", r.ok && r.status.settings.dbRepository === "");
  ({ s: after, call } = await scanOne("sha256:ddd4"));
  check("no database option without one", !call.includes("--db-repository") && call.includes("--java-db-repository"), call);
  check("error gone after a good scan", !after?.errors["sha256:ddd4"], after?.errors);

  // ---- Settings page
  await p.goto(BASE + "/settings/scans");
  await p.waitForSelector("#scan-extra-ca", { timeout: 10000 });
  await p.waitForFunction(() => /certificate/.test(document.querySelector("#scan-extra-ca")?.textContent ?? ""), null, { timeout: 5000 }).catch(() => {});
  check("certificates row", /^1 certificate from .*extra-ca\.pem$/.test((await p.innerText("#scan-extra-ca")).trim()), await p.innerText("#scan-extra-ca"));
  check("fields filled", await p.inputValue("#scan-db-repository") === "" && await p.inputValue("#scan-java-db-repository") === "harbor.example/proxy/aquasec/trivy-java-db:1");
  check("default shown as placeholder", await p.getAttribute("#scan-db-repository", "placeholder") === "mirror.gcr.io/aquasec/trivy-db:2");
  await p.fill("#scan-db-repository", "registry.local/trivy-db:2");
  await p.locator("#scan-db-repository").press("Enter");
  await p.waitForTimeout(800);
  check("saved from the page", (await status()).settings.dbRepository === "registry.local/trivy-db:2");
  await p.fill("#scan-db-repository", "not a repo");
  await p.locator("#scan-db-repository").press("Enter");
  await p.waitForTimeout(800);
  check("bad value refused with a message", (await p.innerText("body")).includes("isn't a repository reference") && (await status()).settings.dbRepository === "registry.local/trivy-db:2");
  await p.locator("#scan-extra-ca").scrollIntoViewIfNeeded();
  await p.screenshot({ path: S + "/tlsca-settings.png", fullPage: true });

  // German
  await p.evaluate(() => localStorage.setItem("locale", "de"));
  await p.reload();
  await p.waitForSelector("#scan-extra-ca", { timeout: 10000 });
  await p.waitForTimeout(800);
  const de = await p.innerText(".settings__content");
  check("German", /Downloads und Zertifikate/.test(de) && /1 Zertifikat aus/.test(de) && /Schwachstellen-Datenbank/.test(de), de.slice(0, 300));
  await p.evaluate(() => localStorage.setItem("locale", "en"));

  // Clean up
  await agent("setScanSetting", "dbRepository", "");
  await agent("setScanSetting", "javaDbRepository", "");
  await agent("setScanSetting", "enabled", wasOn);

  check("no page errors", errors.length === 0, errors);
  console.log(`tlsca: fails=${fails}`); await b.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
