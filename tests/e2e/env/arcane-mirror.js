// Download a copy of the Arcane template registry for the arcane suite, once:
// the registry, with its URLs pointed at the local server the suite starts on
// 127.0.0.1:8060, and the files of the two templates the suite opens.
// Usage: node arcane-mirror.js <folder>
const fs = require("fs");
const path = require("path");

const SOURCE = "https://registry.getarcane.app";
const LOCAL = "http://127.0.0.1:8060";
const TEMPLATES = [ "actual", "audiobookshelf" ];
const FILES = [ "compose.yaml", ".env.example" ];

(async () => {
    const dir = process.argv[2];
    if (fs.existsSync(path.join(dir, "registry.json"))) {
        return;
    }
    const get = async (url) => {
        const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
        if (!res.ok) {
            throw new Error(`${url}: ${res.status}`);
        }
        return res.text();
    };
    const tmp = dir + ".tmp";
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.mkdirSync(tmp, { recursive: true });
    const registry = await get(`${SOURCE}/registry.json`);
    fs.writeFileSync(path.join(tmp, "registry.json"), registry.split(SOURCE + "/").join(LOCAL + "/"));
    for (const name of TEMPLATES) {
        fs.mkdirSync(path.join(tmp, "templates", name), { recursive: true });
        for (const file of FILES) {
            fs.writeFileSync(path.join(tmp, "templates", name, file), await get(`${SOURCE}/templates/${name}/${file}`));
        }
    }
    // A URL that answers with a web page instead of JSON
    fs.writeFileSync(path.join(tmp, "page.html"), "<!DOCTYPE html><html><body>Not a catalog</body></html>\n");
    fs.rmSync(dir, { recursive: true, force: true });
    fs.renameSync(tmp, dir);
    console.log("Arcane registry downloaded");
})().catch(e => {
    console.log(`Could not download the Arcane registry (${e.message}); the arcane suite will fail`);
});
