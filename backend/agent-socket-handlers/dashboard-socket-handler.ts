import { AgentSocketHandler } from "../agent-socket-handler";
import { DockgeServer } from "../dockge-server";
import { callbackError, callbackResult, checkLogin, DockgeSocket, ValidationError } from "../util-server";
import { AgentSocket } from "../../common/agent-socket";
import { getHostOverview } from "../host-overview";
import { getActivity } from "../activity";
import { ImageUpdateChecker } from "../image-updates";
import { getStackDetails } from "../stack-details";

/** Data for the home dashboard, per host (each agent answers for its own) */
export class DashboardSocketHandler extends AgentSocketHandler {
    create(socket : DockgeSocket, server : DockgeServer, agentSocket : AgentSocket) {

        // CPU, memory and all containers of this host
        agentSocket.on("hostOverview", async (callback) => {
            try {
                checkLogin(socket);
                callbackResult({
                    ok: true,
                    overview: await getHostOverview(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Newest activity entries
        agentSocket.on("activityList", async (limit : unknown, callback) => {
            try {
                checkLogin(socket);
                callbackResult({
                    ok: true,
                    activity: await getActivity(typeof limit === "number" ? limit : 20),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Results of the last image update check
        agentSocket.on("imageUpdates", async (callback) => {
            try {
                checkLogin(socket);
                callbackResult({
                    ok: true,
                    report: ImageUpdateChecker.instance.report(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Check now; answers when done
        agentSocket.on("checkImageUpdates", async (callback) => {
            try {
                checkLogin(socket);
                await ImageUpdateChecker.instance.check();
                callbackResult({
                    ok: true,
                    report: ImageUpdateChecker.instance.report(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Uptime, restarts and the last hour of CPU and memory of a stack's containers
        agentSocket.on("stackDetails", async (stackName : unknown, callback) => {
            try {
                checkLogin(socket);
                if (typeof stackName !== "string" || stackName === "") {
                    throw new ValidationError("Stack name must be a string");
                }
                callbackResult({
                    ok: true,
                    details: await getStackDetails(stackName),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });
    }
}
