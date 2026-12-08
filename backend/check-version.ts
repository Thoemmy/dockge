import { log } from "./log";
import { compareVersions, validate } from "compare-versions";
import packageJSON from "../package.json";
import { Settings } from "./settings";

// How much time in ms to wait between update checks
const UPDATE_CHECKER_INTERVAL_MS = 1000 * 60 * 60 * 48;
// Kontama's releases on GitHub (no release yet: no update is shown)
const CHECK_URL = "https://api.github.com/repos/Thoemmy/kontama/releases?per_page=20";

class CheckVersion {
    version = packageJSON.version;
    latestVersion? : string;
    interval? : NodeJS.Timeout;

    async startInterval() {
        const check = async () => {
            if (await Settings.get("checkUpdate") === false) {
                return;
            }

            log.debug("update-checker", "Retrieving latest versions");

            try {
                const res = await fetch(CHECK_URL, { headers: { "user-agent": "Kontama" } });
                if (!res.ok) {
                    throw new Error(`HTTP ${res.status}`);
                }
                const releases = await res.json() as { tag_name: string, prerelease: boolean, draft: boolean }[];
                const checkBeta = await Settings.get("checkBeta");
                const versions = releases
                    .filter(r => !r.draft && (checkBeta || !r.prerelease))
                    .map(r => r.tag_name.replace(/^v/, ""))
                    .filter(v => validate(v));

                // For debug
                if (process.env.TEST_CHECK_VERSION === "1") {
                    versions.push("1000.0.0");
                }

                this.latestVersion = versions.sort((a, b) => compareVersions(b, a))[0];

            } catch (_) {
                log.info("update-checker", "Failed to check for new versions");
            }

        };

        await check();
        this.interval = setInterval(check, UPDATE_CHECKER_INTERVAL_MS);
    }
}

const checkVersion = new CheckVersion();
export default checkVersion;
