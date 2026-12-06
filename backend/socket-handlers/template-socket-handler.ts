import { SocketHandler } from "../socket-handler.js";
import { DockgeServer } from "../dockge-server";
import { callbackError, callbackResult, checkLogin, DockgeSocket } from "../util-server";
import { buildTemplate, BuildInput, catalogURL, listTemplates, setCatalogURL, templateDetail } from "../templates";

/** App templates: the main Dockge loads the catalog, the stack is created on any host from the editor */
export class TemplateSocketHandler extends SocketHandler {
    create(socket : DockgeSocket, server : DockgeServer) {
        socket.on("templateList", async (fresh : unknown, callback : unknown) => {
            if (typeof fresh === "function") {
                callback = fresh;
                fresh = false;
            }
            try {
                checkLogin(socket);
                callbackResult({
                    ok: true,
                    ...await listTemplates(server, fresh === true),
                }, callback);
            } catch (e) {
                // The URL that failed, so the page can offer to change it
                const url = await catalogURL().catch(() => "");
                callbackError(e, typeof callback === "function" ? (res: object) => (callback as (res: object) => void)({ ...res,
                    url }) : callback);
            }
        });

        socket.on("templateDetail", async (id : unknown, callback : unknown) => {
            try {
                checkLogin(socket);
                callbackResult({
                    ok: true,
                    template: await templateDetail(server, id),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        socket.on("templateBuild", async (input : unknown, callback : unknown) => {
            try {
                checkLogin(socket);
                callbackResult({
                    ok: true,
                    ...await buildTemplate(server, (input && typeof input === "object" ? input : {}) as BuildInput),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        socket.on("setTemplateCatalog", async (url : unknown, callback : unknown) => {
            try {
                checkLogin(socket);
                await setCatalogURL(url);
                callbackResult({
                    ok: true,
                    msg: "Saved",
                    msgi18n: true,
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });
    }
}
