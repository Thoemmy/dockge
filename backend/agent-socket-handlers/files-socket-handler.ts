import { AgentSocketHandler } from "../agent-socket-handler";
import { HoutamaServer } from "../houtama-server";
import { callbackError, callbackResult, checkLogin, HoutamaSocket } from "../util-server";
import { AgentSocket } from "../../common/agent-socket";
import { deleteStackPath, externalMounts, listStackFiles, stackNamedVolumes } from "../stack-files";

/** The Files tab of a stack */
export class FilesSocketHandler extends AgentSocketHandler {
    create(socket : HoutamaSocket, server : HoutamaServer, agentSocket : AgentSocket) {
        // One folder; options: path (relative), root ("" for the stack folder, or a host folder the stack mounts)
        agentSocket.on("stackFiles", async (stackName : unknown, options : unknown, callback) => {
            if (typeof options === "function") {
                callback = options;
                options = {};
            }
            try {
                checkLogin(socket);
                const { path = "", root = "" } = (options && typeof options === "object" ? options : {}) as { path?: unknown; root?: unknown };
                const listing = await listStackFiles(server, stackName, path, root);
                callbackResult({
                    ok: true,
                    ...listing,
                    // With the stack folder's top level: the folders mounted from elsewhere
                    // and its named volumes
                    ...(!path && !root ? { external: await externalMounts(server, stackName),
                        volumes: await stackNamedVolumes(server, stackName) } : {}),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        agentSocket.on("deleteStackPath", async (stackName : unknown, path : unknown, callback) => {
            try {
                checkLogin(socket);
                await deleteStackPath(server, stackName, path);
                callbackResult({
                    ok: true,
                    msg: "Deleted",
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });
    }
}
