import { AgentSocketHandler } from "../agent-socket-handler";
import { HoutamaServer } from "../houtama-server";
import { callbackError, callbackResult, checkLogin, HoutamaSocket, ValidationError } from "../util-server";
import { AgentSocket } from "../../common/agent-socket";
import { setScanSetting, VulnScanner } from "../scans";

/**
 * Vulnerability scans, per host (each agent scans its own images and keeps
 * its own scan settings)
 */
export class ScanSocketHandler extends AgentSocketHandler {
    create(socket : HoutamaSocket, server : HoutamaServer, agentSocket : AgentSocket) {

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
