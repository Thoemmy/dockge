// Git sync: add repo, import stacks, new commit, diff, sync, drift, link, unlink
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const fs = require("fs");
let fails = 0;
const check = (n, ok, x) => { console.log((ok ? "ok   " : "FAIL ") + n + (ok ? "" : "  -> " + JSON.stringify(x))); if (!ok) fails++; };
const S = process.env.E2E_WORK;
const sh = (c) => execSync(c, { cwd: S, encoding: "utf8" });
(async () => {
  sh("./gitreset.sh");
  const b = await chromium.launch(); const errors = [];
  const login = async (opts, url) => { const ctx = await b.newContext(opts); const p = await ctx.newPage();
    p.on("pageerror", e => errors.push(e.message)); p.on("console", m => m.type() === "error" && errors.push(m.text()));
    await p.goto("http://localhost:5001" + url);
    await p.fill("#floatingInput", "admin"); await p.fill("#floatingPassword", "Sh0tsPassw0rd!x"); await p.click("button[type=submit]");
    return p; };
  const p = await login({ viewport: { width: 1440, height: 1000 } }, "/git");
  await p.waitForSelector(".git-page"); await p.waitForTimeout(800);
  check("/git opens settings page", p.url().endsWith("/settings/git"), p.url());
  check("empty state", (await p.textContent(".git-page")).includes("No repositories yet"));

  // Private repo without token: error stays in the dialog
  await p.click(".git-page__actions >> text=Add repository");
  await p.fill("#repo-url", "http://localhost:5050/private/secret.git");
  await p.click(".modal-footer >> text=Add repository");
  await p.waitForSelector(".repo-form__error", { timeout: 15000 });
  check("private without token: error", (await p.textContent(".repo-form__error")).includes("private"), await p.textContent(".repo-form__error"));
  // Wrong token
  await p.fill("#repo-token", "wrong");
  await p.click(".modal-footer >> text=Add repository"); await p.waitForTimeout(1500);
  check("wrong token: access denied", (await p.textContent(".repo-form__error")).includes("Access denied"), await p.textContent(".repo-form__error"));
  // Right token
  await p.fill("#repo-token", "secret-token");
  await p.click(".modal-footer >> text=Add repository");
  await p.waitForSelector(".git-repo", { timeout: 15000 }); await p.waitForTimeout(500);
  check("private repo added", (await p.textContent(".git-repo")).includes("private/secret"));
  check("key chip", await p.$(".git-repo [data-icon=key]") !== null);
  // Remove it again
  await p.click(".git-repo .dropdown-toggle, .git-repo [aria-label^='Actions for']");
  await p.click("text=Remove repository"); await p.click(".modal-footer >> text=Remove repository"); await p.waitForTimeout(800);
  check("removed", (await p.$$(".git-repo")).length === 0);

  // Public repo
  await p.click(".git-page__actions >> text=Add repository");
  await p.fill("#repo-url", "http://localhost:5050/homelab.git");
  await p.click(".modal-footer >> text=Add repository");
  await p.waitForSelector(".git-repo", { timeout: 15000 }); await p.waitForTimeout(500);
  const repoText = await p.textContent(".git-repo");
  check("repo panel", repoText.includes("homelab") && repoText.includes("main") && /checked/.test(repoText), repoText);

  // Import both folders
  await p.click(".git-repo >> text=Import stacks");
  await p.waitForSelector(".import__row");
  const folders = await p.$$eval(".import__path", x => x.map(e => e.textContent));
  await p.screenshot({ path: process.env.E2E_WORK + "/import-dialog.png" });
  check("folders found", JSON.stringify(folders) === JSON.stringify([ "apps/db", "apps/web" ]), folders);
  check("button counts 2", (await p.textContent(".modal-footer")).includes("Import 2 stacks"));
  await p.screenshot({ path: S + "/git-import.png" });
  await p.click(".modal-footer >> text=Import 2 stacks");
  await p.waitForSelector(".git-stack", { timeout: 15000 });
  // The stack list refresh carries the state: wait for it, not a fixed time
  await p.waitForFunction(() => { const s = [ ...document.querySelectorAll(".git-stack") ]; return s.length === 2 && s.every(e => e.innerText.includes("synced")); }, null, { timeout: 15000 }).catch(() => {});
  const stacks = await p.$$eval(".git-stack", x => x.map(e => e.innerText.replace(/\s+/g, " ")));
  check("stacks listed synced", stacks.length === 2 && stacks.every(s => s.includes("synced")), stacks);
  check("files written, .env not", fs.existsSync(S + "/dk-stacks/web/config/nginx.conf") && !fs.existsSync(S + "/dk-stacks/web/.env"));
  await p.screenshot({ path: S + "/git-page.png", fullPage: true });

  // Stack page
  await p.goto("http://localhost:5001/compose/web"); await p.waitForSelector(".stack-git"); await p.waitForTimeout(500);
  check("header pill synced", (await p.textContent(".stack-head__git")).includes("synced"));
  const card = await p.textContent(".stack-git");
  check("card facts", card.includes("homelab") && card.includes("apps/web") && /[0-9a-f]{7}/.test(card), card);
  check("no sync buttons when synced", await p.$(".stack-git__actions") === null);
  check("sidebar pill", await p.$(".item__git") !== null);

  // New commit in Git
  sh("cd gitsrv/work && sed -i 's/nginx:1.27/nginx:1.28/' apps/web/compose.yaml && git commit -qam 'Update nginx to 1.28' && git push -q ../repos/homelab.git main 2>/dev/null");
  await p.click(".stack-git__head [aria-label='Check for changes']");
  await p.waitForSelector(".stack-git__commits", { timeout: 15000 });
  check("new commit listed", (await p.textContent(".stack-git__commits")).includes("Update nginx to 1.28"));
  check("header pill new in Git", (await p.textContent(".stack-head__git")).includes("new in Git"));
  await p.screenshot({ path: S + "/git-behind.png" });
  await p.click("text=Show 1 changed file");
  await p.waitForSelector(".editor-diff__row--add");
  const added = await p.$$eval(".editor-diff__row--add", x => x.map(e => e.textContent));
  check("diff shows new image", added.some(t => t.includes("nginx:1.28")), added);
  await p.screenshot({ path: S + "/git-diff.png" });
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  await p.click(".stack-git__actions >> text=Sync files");
  await p.click(".modal-footer >> text=Sync files"); await p.waitForTimeout(1500);
  check("file updated", fs.readFileSync(S + "/dk-stacks/web/compose.yaml", "utf8").includes("nginx:1.28"));
  check("synced again", (await p.textContent(".stack-head__git")).includes("synced"));

  // Local change: drift
  fs.appendFileSync(S + "/dk-stacks/web/compose.yaml", "# local\n");
  await p.click(".stack-git__head [aria-label='Check for changes']"); await p.waitForTimeout(1500);
  check("drift pill", (await p.textContent(".stack-head__git")).includes("changed locally"));
  check("drift note", (await p.textContent(".stack-git")).includes("changed on this host"));
  check("sync offered for drift", (await p.textContent(".stack-git")).includes("Show 1 changed file"));

  // Edit mode banner
  await p.click(".stack-toolbar >> text=Edit"); await p.waitForTimeout(600);
  check("editor banner", (await p.textContent(".stack-editor")).includes("loaded from Git"));
  await p.click("text=Discard").catch(() => {}); await p.waitForTimeout(600);

  // Sync & deploy (the fake docker runs compose up)
  await p.goto("http://localhost:5001/compose/web"); await p.waitForSelector(".stack-git__actions"); await p.waitForTimeout(400);
  await p.click(".stack-git__actions >> text=Sync & deploy");
  check("confirm warns about local changes", (await p.textContent(".modal-body")).includes("overwritten"));
  await p.click(".modal-footer >> text=Sync & deploy"); await p.waitForTimeout(3000);
  check("local change gone", !fs.readFileSync(S + "/dk-stacks/web/compose.yaml", "utf8").includes("# local"));
  check("synced after deploy", (await p.textContent(".stack-head__git")).includes("synced"));

  // Link an existing stack: db folder is taken, offered disabled
  await p.goto("http://localhost:5001/compose/demo"); await p.waitForSelector(".stack-head"); await p.waitForTimeout(600);
  check("no Git card for unlinked", await p.$(".stack-git") === null);
  await p.click(".stack-toolbar [aria-label='More actions']"); await p.click("text=Link to Git");
  await p.waitForSelector("#link-folder"); await p.waitForTimeout(800);
  const opts = await p.$$eval("#link-folder option", x => x.map(o => ({ t: o.textContent.trim(), d: o.disabled })));
  check("folders offered, linked ones disabled", opts.length === 2 && opts.every(o => o.d), opts);
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);

  // Unlink web
  await p.goto("http://localhost:5001/compose/web"); await p.waitForSelector(".stack-git"); await p.waitForTimeout(400);
  await p.click(".stack-git [aria-label='Git actions']"); await p.click("text=Unlink from Git");
  await p.click(".modal-footer >> text=Unlink from Git"); await p.waitForTimeout(1000);
  check("card gone after unlink", await p.$(".stack-git") === null);
  check("files stay", fs.existsSync(S + "/dk-stacks/web/compose.yaml"));

  // Activity on the dashboard
  await p.goto("http://localhost:5001/"); await p.waitForTimeout(1500);
  check("activity: synced from Git", (await p.textContent("body")).includes("synced from Git"));

  // Phone
  const m = await login({ viewport: { width: 390, height: 844 }, isMobile: true }, "/stacks");
  await m.waitForSelector(".stacks-head__git"); await m.click(".stacks-head__git"); await m.waitForSelector(".git-repo"); await m.waitForTimeout(500);
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check("phone: no overflow", overflow <= 0, overflow);
  await m.screenshot({ path: S + "/git-phone.png", fullPage: true });

  check("no page errors", errors.length === 0, errors);
  await b.close();
  sh("./gitreset.sh");
  console.log(fails ? `${fails} FAILED` : "ALL PASS");
})();
