// Part 4: the stack editor
const { chromium } = require("playwright");
const BASE = "http://localhost:5001";
const OUT = process.env.E2E_WORK + "/shots4/";
let fails = 0;
const check = (name, ok, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  (" + extra + ")" : ""}`); if (!ok) fails++; };

(async () => {
    const browser = await chromium.launch();
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    const errors = [];
    p.on("pageerror", e => errors.push(String(e)));
    p.on("console", m => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
    p.on("dialog", d => d.accept());
    await p.goto(BASE + "/"); await p.waitForTimeout(1500);
    await p.fill("#floatingInput", "admin"); await p.fill("#floatingPassword", "Sh0tsPassw0rd!x");
    await p.click("button[type=submit]"); await p.waitForTimeout(2000);
    await p.evaluate(() => localStorage.removeItem("kontama.editorView"));

    await p.goto(BASE + "/compose/nextcloud"); await p.waitForTimeout(2500);
    await p.click(".stack-toolbar >> text=Edit"); await p.waitForTimeout(800);

    const actions = (await p.locator(".stack-toolbar > .btn").allInnerTexts()).map(s => s.trim());
    check("edit actions", actions.join(",") === "Discard,Save draft,Save & deploy", actions.join(","));
    check("editing label", (await p.locator(".stack-head__eyebrow").innerText()).includes("Editing stack"));
    check("no changes chip", (await p.locator(".stack-head__changes").innerText()).includes("No unsaved changes"));
    check("split is default", (await p.locator(".view-switch__item.active").innerText()).trim() === "Split");
    const navServices = (await p.locator(".editor-nav__group").first().locator("li .editor-nav__name").allInnerTexts());
    check("nav lists services", navServices.join(",") === "app,db,redis", navServices.join(","));
    check("nav live shapes", await p.locator(".editor-nav .dk-status").count() === 3);
    check("first service selected", (await p.locator(".inspector__title").innerText()) === "app");
    check("status line", /Ln 1, Col 1/.test(await p.locator(".editor-file__status").innerText()));
    check("no errors", (await p.locator(".editor-file__status").innerText()).includes("No errors"));
    await p.screenshot({ path: OUT + "split.png" });

    // edit via inspector: image + restart policy
    await p.fill("#image-app", "nextcloud:30-apache"); await p.waitForTimeout(300);
    await p.click(".segmented__item >> text=Always"); await p.waitForTimeout(500);
    const yaml = await p.locator("#editor-file-compose .cm-content").innerText();
    check("yaml updated from form", yaml.includes("nextcloud:30-apache") && /restart: always/.test(yaml));
    check("modified marker", await p.locator(".editor-nav__mark--modified").count() === 1);
    const chip = await p.locator(".stack-head__changes").innerText();
    check("changes chip counts", /^[1-9]\d* unsaved change/.test(chip.trim()), chip);
    check("compose tab dot", await p.locator("#editor-file-tab-compose .editor-file__dot").count() === 1);

    // ports through the form
    await p.click(".inspector button:has-text('Add Port')"); await p.waitForTimeout(200);
    const portInputs = p.locator(".inspector__field", { hasText: "Ports" }).locator("input");
    await portInputs.last().fill("9000:9000"); await p.waitForTimeout(400);
    check("port added to yaml", (await p.locator("#editor-file-compose .cm-content").innerText()).includes("9000:9000"));

    // yaml -> form
    await p.locator("#editor-file-compose .cm-line", { hasText: "redis:7-alpine" }).click();
    await p.keyboard.press("End"); await p.keyboard.type("-x"); await p.waitForTimeout(400);
    await p.locator(".stack-head__title").click();
    await p.click(".editor-nav__item >> text=redis"); await p.waitForTimeout(300);
    check("form follows yaml", (await p.inputValue("#image-redis")) === "redis:7-alpine-x");
    check("yaml edit marks service", await p.locator(".editor-nav li", { hasText: "redis" }).locator(".editor-nav__mark--modified").count() === 1);

    // delete a service
    await p.click(".inspector__delete"); await p.waitForTimeout(300);
    check("service deleted", !(await p.locator("#editor-file-compose .cm-content").innerText()).includes("redis:7-alpine"));
    check("next service selected", (await p.locator(".inspector__title").innerText()) === "db");
    await p.click(".editor-nav__item >> text=app"); await p.waitForTimeout(200);

    // add a service
    await p.click(".editor-nav__item--add"); await p.fill(".editor-nav__add input", "worker"); await p.press(".editor-nav__add input", "Enter"); await p.waitForTimeout(400);
    check("new service selected", (await p.locator(".inspector__title").innerText()) === "worker");
    check("new marker", await p.locator(".editor-nav__mark--new").count() === 1);

    // stack sections
    await p.click(".editor-nav__item >> text=Networks"); await p.waitForTimeout(300);
    check("networks section", (await p.locator(".stack-editor__title").innerText()) === "Networks");
    check("networks section adds nothing", !(await p.locator("#editor-file-compose .cm-content").innerText()).includes("networks: {}"));
    await p.click(".editor-nav__item >> text=.env"); await p.waitForTimeout(300);
    check(".env opens env file", await p.locator("#editor-file-tab-env[aria-selected=true]").count() === 1);
    await p.click(".editor-nav__item >> text=app"); await p.waitForTimeout(300);
    check("back to compose", await p.locator("#editor-file-tab-compose[aria-selected=true]").count() === 1);

    // yaml error inline
    await p.click("#editor-file-compose .cm-content");
    await p.keyboard.press("Control+End");
    await p.keyboard.type("\n  bad: [unclosed");
    await p.waitForTimeout(900);
    check("error count", /1 error|errors/.test(await p.locator(".editor-file__status").innerText()), await p.locator(".editor-file__status").innerText());
    check("error banner", await p.locator(".editor-file__error").count() === 1);
    check("inline diagnostic", await p.locator("#editor-file-compose .cm-lintRange-error, #editor-file-compose .cm-lint-marker-error").count() > 0);
    check("cursor moved", !/Ln 1, Col 1/.test(await p.locator(".editor-file__status").innerText()));
    await p.screenshot({ path: OUT + "error.png" });
    for (let i = 0; i < 16; i++) await p.keyboard.press("Backspace");
    await p.waitForTimeout(900);
    check("error cleared", await p.locator(".editor-file__error").count() === 0);
    await p.locator(".stack-head__title").click();

    // views
    await p.click(".view-switch__item >> text=YAML only"); await p.waitForTimeout(300);
    check("yaml view hides nav and inspector", await p.locator(".editor-nav").count() === 0 && await p.locator(".stack-editor__inspector").count() === 0);
    await p.click(".view-switch__item >> text=Form only"); await p.waitForTimeout(300);
    check("form view hides file", await p.locator(".editor-file").count() === 0 && await p.locator(".stack-editor__inspector").count() === 1);
    await p.screenshot({ path: OUT + "form.png" });
    await p.click(".view-switch__item >> text=Diff"); await p.waitForTimeout(300);
    check("diff shows additions", await p.locator(".editor-diff__row--add").count() > 0 && await p.locator(".editor-diff__row--remove").count() > 0);
    check("diff count badge", await p.locator(".view-switch__count").count() === 1);
    await p.screenshot({ path: OUT + "diff.png", fullPage: true });
    await p.reload(); await p.waitForTimeout(2500);
    await p.click(".stack-toolbar >> text=Edit"); await p.waitForTimeout(600);
    check("view remembered", (await p.locator(".view-switch__item.active").innerText()).trim().startsWith("Diff"));
    check("diff empty after reload", await p.locator(".editor-diff .dk-panel__empty").count() === 1);
    await p.click(".view-switch__item >> text=Split");

    // discard
    await p.fill("#image-app", "x"); await p.waitForTimeout(300);
    await p.click(".stack-toolbar >> text=Discard"); await p.waitForTimeout(1500);
    check("discard back to tabs", await p.locator("[role=tablist]").count() > 0);

    // dark
    await p.evaluate(() => localStorage.setItem("theme", "dark"));
    await p.reload(); await p.waitForTimeout(2000);
    await p.click(".stack-toolbar >> text=Edit"); await p.waitForTimeout(600);
    await p.screenshot({ path: OUT + "split-dark.png" });
    await p.evaluate(() => localStorage.setItem("theme", "light"));

    // narrower
    await p.setViewportSize({ width: 1100, height: 900 }); await p.waitForTimeout(400);
    await p.screenshot({ path: OUT + "split-1100.png", fullPage: true });

    // new stack
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.goto(BASE + "/compose"); await p.waitForTimeout(1500);
    check("add: general selected", (await p.locator(".stack-editor__title").innerText()) === "General");
    check("add: no phantom changes", (await p.locator("h1").innerText()).trim() === "New stack");
    await p.screenshot({ path: OUT + "add.png" });

    // deploy output drawer: deploy demo
    await p.goto(BASE + "/compose/demo"); await p.waitForTimeout(2000);
    await p.click(".stack-toolbar >> text=Edit"); await p.waitForTimeout(500);
    await p.click(".stack-toolbar >> text=Save & deploy"); await p.waitForTimeout(3000);
    check("output drawer shown", await p.locator(".output").isVisible());
    check("output drawer open", await p.locator("#deploy-output").isVisible());
    await p.screenshot({ path: OUT + "drawer.png" });
    await p.click(".output__head"); await p.waitForTimeout(200);
    check("drawer collapses", !(await p.locator("#deploy-output").isVisible()));

    // mobile
    const m = await browser.newContext({ ...require("playwright").devices["iPhone 13"] });
    const mp = await m.newPage();
    mp.on("pageerror", e => errors.push(String(e)));
    await mp.goto(BASE + "/"); await mp.waitForTimeout(1500);
    await mp.fill("#floatingInput", "admin"); await mp.fill("#floatingPassword", "Sh0tsPassw0rd!x");
    await mp.click("button[type=submit]"); await mp.waitForTimeout(2000);
    await mp.goto(BASE + "/compose/nextcloud"); await mp.waitForTimeout(2500);
    await mp.click(".mobile-top .dropdown-toggle"); await mp.click(".mobile-top [role=menuitem] >> text=Edit"); await mp.waitForTimeout(600);
    const mviews = (await mp.locator(".view-switch__item").allInnerTexts()).map(s => s.trim());
    check("mobile views", mviews.join(",") === "YAML only,Form only,Diff", mviews.join(","));
    check("mobile chips", await mp.locator(".editor-nav--chips").count() === 1);
    const overflow = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check("mobile no overflow", overflow <= 0, String(overflow));
    await mp.screenshot({ path: OUT + "mobile-form.png" });
    await mp.click(".view-switch__item >> text=YAML only"); await mp.waitForTimeout(300);
    await mp.screenshot({ path: OUT + "mobile-yaml.png" });

    check("no page errors", errors.length === 0, errors.join(" | "));
    console.log(fails ? `${fails} FAILED` : "ALL PASS");
    await browser.close();
})();
