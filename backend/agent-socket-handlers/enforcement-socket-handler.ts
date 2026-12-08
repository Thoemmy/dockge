import { AgentSocketHandler } from "../agent-socket-handler";
import { KontamaServer } from "../kontama-server";
import { callbackError, callbackResult, checkLogin, KontamaSocket } from "../util-server";
import { AgentSocket } from "../../common/agent-socket";
import { enforcementStatus, setEnforcementSetting } from "../enforcement";

/** Enforcement settings, per host */
export class EnforcementSocketHandler extends AgentSocketHandler {
    create(socket : KontamaSocket, server : KontamaServer, agentSocket : AgentSocket) {

        // Settings, and whether the checks they need are on
        agentSocket.on("enforcementStatus", async (callback) => {
            try {
                checkLogin(socket);
                callbackResult({
                    ok: true,
                    status: await enforcementStatus(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // One setting: enabled, signatures or kev
        agentSocket.on("setEnforcementSetting", async (key : unknown, value : unknown, callback) => {
            try {
                checkLogin(socket);
                await setEnforcementSetting(key, value);
                callbackResult({
                    ok: true,
                    status: await enforcementStatus(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });
    }
}
