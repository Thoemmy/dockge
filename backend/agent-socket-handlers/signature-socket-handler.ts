import { AgentSocketHandler } from "../agent-socket-handler";
import { HoutamaServer } from "../houtama-server";
import { callbackError, callbackResult, checkLogin, HoutamaSocket, ValidationError } from "../util-server";
import { AgentSocket } from "../../common/agent-socket";
import { deleteSignatureRule, saveSignatureRule, setSignatureSetting, SignatureChecker } from "../signatures";

/**
 * Image signatures, per host (each agent checks its own images and keeps its
 * own trust rules)
 */
export class SignatureSocketHandler extends AgentSocketHandler {
    create(socket : HoutamaSocket, server : HoutamaServer, agentSocket : AgentSocket) {

        // Settings, rules and queue
        agentSocket.on("signatureStatus", async (callback) => {
            try {
                checkLogin(socket);
                callbackResult({
                    ok: true,
                    status: await SignatureChecker.instance.status(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // One setting: enabled, afterUpdate or image
        agentSocket.on("setSignatureSetting", async (key : unknown, value : unknown, callback) => {
            try {
                checkLogin(socket);
                await setSignatureSetting(key, value);
                callbackResult({
                    ok: true,
                    status: await SignatureChecker.instance.status(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Add or change a trust rule
        agentSocket.on("saveSignatureRule", async (rule : unknown, callback) => {
            try {
                checkLogin(socket);
                await saveSignatureRule(rule);
                callbackResult({
                    ok: true,
                    status: await SignatureChecker.instance.status(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Remove a trust rule
        agentSocket.on("deleteSignatureRule", async (id : unknown, callback) => {
            try {
                checkLogin(socket);
                await deleteSignatureRule(id);
                callbackResult({
                    ok: true,
                    status: await SignatureChecker.instance.status(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Queue images: a list of image IDs, or "all"
        agentSocket.on("checkSignatures", async (ids : unknown, callback) => {
            try {
                checkLogin(socket);
                let queued: number;
                if (ids === "all") {
                    queued = await SignatureChecker.instance.checkAll();
                } else if (Array.isArray(ids) && ids.every(id => typeof id === "string") && ids.length <= 1000) {
                    queued = await SignatureChecker.instance.checkImages(ids);
                } else {
                    throw new ValidationError("Images must be a list of IDs or \"all\"");
                }
                callbackResult({
                    ok: true,
                    queued,
                    status: await SignatureChecker.instance.status(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });
    }
}
