import { SocketHandler } from "../socket-handler.js";
import { HoutamaServer } from "../houtama-server";
import { callbackError, callbackResult, checkLogin, HoutamaSocket } from "../util-server";
import { addCatalog, buildTemplate, BuildInput, catalogState, listTemplates, removeCatalog, selectCatalog, templateDetail } from "../templates";

/** App templates: the main Houtama loads the catalog, the stack is created on any host from the editor */
export class TemplateSocketHandler extends SocketHandler {
    create(socket : HoutamaSocket, server : HoutamaServer) {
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
                // The catalogs, so the page can switch away from the one that failed
                const state = await catalogState().catch(() => ({}));
                callbackError(e, typeof callback === "function" ? (res: object) => (callback as (res: object) => void)({ ...res,
                    ...state }) : callback);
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

        // Catalogs: add (loads it once first), remove, switch
        const catalogEvent = (event: string, run: (url: unknown) => Promise<void>) => {
            socket.on(event, async (url : unknown, callback : unknown) => {
                try {
                    checkLogin(socket);
                    await run(url);
                    callbackResult({
                        ok: true,
                        ...await catalogState(),
                    }, callback);
                } catch (e) {
                    callbackError(e, callback);
                }
            });
        };
        // The list of catalogs, without loading one (Settings → Templates)
        socket.on("templateCatalogs", async (callback : unknown) => {
            try {
                checkLogin(socket);
                callbackResult({
                    ok: true,
                    ...await catalogState(),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        catalogEvent("addTemplateCatalog", url => addCatalog(server, url));
        catalogEvent("removeTemplateCatalog", removeCatalog);
        catalogEvent("selectTemplateCatalog", selectCatalog);
    }
}
