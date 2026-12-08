import { AgentSocketHandler } from "../agent-socket-handler";
import { KontamaServer } from "../kontama-server";
import { callbackError, callbackResult, checkLogin, KontamaSocket, ValidationError } from "../util-server";
import { AgentSocket } from "../../common/agent-socket";
import { scanSettings, setScanSetting, VulnScanner } from "../scans";
import { createSbomTicket, imagePackages, SBOM_FORMATS, searchPackages } from "../sbom";
import type { SbomFormat } from "../sbom";
import { compareState, startCompare } from "../update-compare";

/**
 * Vulnerability scans, per host (each agent scans its own images and keeps
 * its own scan settings)
 */
export class ScanSocketHandler extends AgentSocketHandler {
    create(socket : KontamaSocket, server : KontamaServer, agentSocket : AgentSocket) {

        // Settings and queue
        agentSocket.on("scanStatus", async (callback) => {
            try {
                checkLogin(socket);
                callbackResult({
                    ok: true,
                    status: await VulnScanner.instance.status(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // One setting: enabled, afterUpdate, schedule or image
        agentSocket.on("setScanSetting", async (key : unknown, value : unknown, callback) => {
            try {
                checkLogin(socket);
                await setScanSetting(key, value);
                callbackResult({
                    ok: true,
                    status: await VulnScanner.instance.status(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Queue images: a list of image IDs, or "all"
        agentSocket.on("scanImages", async (ids : unknown, callback) => {
            try {
                checkLogin(socket);
                let queued: number;
                if (ids === "all") {
                    queued = await VulnScanner.instance.scanAll();
                } else if (Array.isArray(ids) && ids.every(id => typeof id === "string") && ids.length <= 1000) {
                    queued = await VulnScanner.instance.scanImages(ids);
                } else {
                    throw new ValidationError("Images must be a list of IDs or \"all\"");
                }
                callbackResult({
                    ok: true,
                    queued,
                    status: await VulnScanner.instance.status(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // The stored scan of one image, with its findings
        agentSocket.on("imageScan", async (id : unknown, callback) => {
            try {
                checkLogin(socket);
                if (typeof id !== "string" || id === "") {
                    throw new ValidationError("Image ID must be a string");
                }
                callbackResult({
                    ok: true,
                    scan: await VulnScanner.instance.imageScan(id),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // What the update of an image fixes and adds, as far as compared
        agentSocket.on("updateCompare", async (id : unknown, callback) => {
            try {
                checkLogin(socket);
                if (typeof id !== "string" || id === "") {
                    throw new ValidationError("Image ID must be a string");
                }
                callbackResult({
                    ok: true,
                    compare: await compareState(id),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Scan the newer image from the registry and compare; answers at once
        agentSocket.on("compareUpdate", async (id : unknown, callback) => {
            try {
                checkLogin(socket);
                if (typeof id !== "string" || id === "") {
                    throw new ValidationError("Image ID must be a string");
                }
                callbackResult({
                    ok: true,
                    compare: await startCompare(id),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // All vulnerabilities of the host, ranked, for the Security page
        agentSocket.on("securityOverview", async (callback) => {
            try {
                checkLogin(socket);
                callbackResult({
                    ok: true,
                    overview: await VulnScanner.instance.securityOverview(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // The packages of one image (from its latest scan)
        agentSocket.on("imagePackages", async (id : unknown, callback) => {
            try {
                checkLogin(socket);
                if (typeof id !== "string" || id === "") {
                    throw new ValidationError("Image ID must be a string");
                }
                callbackResult({
                    ok: true,
                    packages: await imagePackages(id),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Packages of all scanned images by name or purl ("name@version")
        agentSocket.on("searchPackages", async (query : unknown, callback) => {
            try {
                checkLogin(socket);
                if (typeof query !== "string" || query.length > 200) {
                    throw new ValidationError("Search must be a string");
                }
                callbackResult({
                    ok: true,
                    ...await searchPackages(query),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Make an image's SBOM; answers with a ticket to download it over HTTP (sbom.ts)
        agentSocket.on("sbomTicket", async (id : unknown, format : unknown, callback) => {
            try {
                checkLogin(socket);
                if (typeof id !== "string" || !/^sha256:[A-Za-z0-9]+$/.test(id)) {
                    throw new ValidationError("Image ID must be sha256:...");
                }
                if (typeof format !== "string" || !Object.hasOwn(SBOM_FORMATS, format)) {
                    throw new ValidationError("Unknown SBOM format");
                }
                const settings = await scanSettings();
                if (!settings.enabled) {
                    throw new ValidationError("scansOff");
                }
                const scan = await VulnScanner.instance.imageScan(id);
                callbackResult({
                    ok: true,
                    ...await createSbomTicket(id, scan?.ref ?? id, format as SbomFormat, settings.image),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Findings per stack, for the stacks list
        agentSocket.on("stackScans", async (callback) => {
            try {
                checkLogin(socket);
                const status = await VulnScanner.instance.status();
                callbackResult({
                    ok: true,
                    enabled: status.settings.enabled,
                    stacks: status.settings.enabled ? await VulnScanner.instance.stackReport() : {},
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });
    }
}
