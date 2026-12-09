import { SocketHandler } from "../socket-handler.js";
import { KontamaServer } from "../kontama-server";
import { callbackError, callbackResult, checkLogin, KontamaSocket } from "../util-server";
import { addCatalog, buildTemplate, BuildInput, catalogState, listTemplates, removeCatalog, selectCatalog, templateDetail } from "../templates";
import { recordAudit } from "../audit";

/** App templates: the main Kontama loads the catalog, the stack is created on any host from the editor */
export class TemplateSocketHandler extends SocketHandler {
    create(socket : KontamaSocket, server : KontamaServer) {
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
        const catalogEvent = (event: string, action: string, run: (url: unknown) => Promise<void>) => {
            socket.on(event, async (url : unknown, callback : unknown) => {
                try {
                    checkLogin(socket);
                    await run(url);
                    recordAudit({ action,
                        socket,
                        ok: true,
                        target: typeof url === "string" ? url : "" });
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

        catalogEvent("addTemplateCatalog", "template_catalog_added", url => addCatalog(server, url));
        catalogEvent("removeTemplateCatalog", "template_catalog_removed", removeCatalog);
        catalogEvent("selectTemplateCatalog", "template_catalog_selected", selectCatalog);
    }
}
