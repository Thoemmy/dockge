import { SocketHandler } from "../socket-handler.js";
import { KontamaServer } from "../kontama-server";
import { log } from "../log";
import { checkLogin, KontamaSocket } from "../util-server";
import { AgentSocket } from "../../common/agent-socket";
import { ALL_ENDPOINTS } from "../../common/util-common";
import { auditAgentCall } from "../audit";

export class AgentProxySocketHandler extends SocketHandler {

    create2(socket : KontamaSocket, server : KontamaServer, agentSocket : AgentSocket) {
        // Agent - proxying requests if needed
        socket.on("agent", async (endpoint : unknown, eventName : unknown, ...args : unknown[]) => {
            try {
                checkLogin(socket);

                // Check Type
                if (typeof(endpoint) !== "string") {
                    throw new Error("Endpoint must be a string: " + endpoint);
                }
                if (typeof(eventName) !== "string") {
                    throw new Error("Event name must be a string");
                }

                // Changes worth auditing are recorded here, on the host the
                // user signed in to, with their name and address
                if (endpoint !== ALL_ENDPOINTS) {
                    args = auditAgentCall(socket, endpoint === socket.endpoint ? "" : endpoint, eventName, args);
                }

                if (endpoint === ALL_ENDPOINTS) {      // Send to all endpoints
                    log.debug("agent", "Sending to all endpoints: " + eventName);
                    socket.instanceManager.emitToAllEndpoints(eventName, ...args);

                } else if (!endpoint || endpoint === socket.endpoint) {      // Direct connection or matching endpoint
                    log.debug("agent", "Matched endpoint: " + eventName);
                    agentSocket.call(eventName, ...args);

                } else {
                    log.debug("agent", "Proxying request to " + endpoint + " for " + eventName);
                    await socket.instanceManager.emitToEndpoint(endpoint, eventName, ...args);
                }
            } catch (e) {
                if (e instanceof Error) {
                    log.warn("agent", e.message);
                }
            }
        });
    }

    create(socket : KontamaSocket, server : KontamaServer) {
        throw new Error("Method not implemented. Please use create2 instead.");
    }
}
