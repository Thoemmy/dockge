import { AgentSocketHandler } from "../agent-socket-handler";
import { HoutamaServer } from "../houtama-server";
import { callbackError, callbackResult, checkLogin, HoutamaSocket } from "../util-server";
import { AgentSocket } from "../../common/agent-socket";
import { createNetwork, listNetworks, NetworkOptions, pruneNetworks, removeNetwork } from "../networks";

/** The Networks page, per host (each agent answers for its own) */
export class NetworkSocketHandler extends AgentSocketHandler {
    create(socket : HoutamaSocket, _server : HoutamaServer, agentSocket : AgentSocket) {
        agentSocket.on("networkList", async (callback) => {
            try {
                checkLogin(socket);
                callbackResult({
                    ok: true,
                    networks: await listNetworks(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        agentSocket.on("createNetwork", async (options : unknown, callback) => {
            try {
                checkLogin(socket);
                await createNetwork((typeof options === "object" && options !== null ? options : {}) as NetworkOptions);
                callbackResult({
                    ok: true,
                    msg: "networkCreated",
                    msgi18n: true,
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        agentSocket.on("removeNetwork", async (name : unknown, callback) => {
            try {
                checkLogin(socket);
                await removeNetwork(name);
                callbackResult({
                    ok: true,
                    msg: "networkRemoved",
                    msgi18n: true,
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Remove every network no container is attached to
        agentSocket.on("pruneNetworks", async (callback) => {
            try {
                checkLogin(socket);
                callbackResult({
                    ok: true,
                    removed: await pruneNetworks(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });
    }
}
