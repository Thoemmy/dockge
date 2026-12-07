import { AgentSocketHandler } from "../agent-socket-handler";
import { HoutamaServer } from "../houtama-server";
import { callbackError, callbackResult, checkLogin, HoutamaSocket } from "../util-server";
import { AgentSocket } from "../../common/agent-socket";
import { dockerConfigDir, listRegistries, loginRegistry, logoutRegistry, normalizeServer, testRegistry } from "../registries";
import { ImageUpdateChecker, parseImageRef } from "../image-updates";

/**
 * Registries the last update check couldn't read without a login, with the
 * images that need it
 * @param loggedIn Registries this host is logged in to
 * @returns Registry and image names, sorted
 */
function registriesNeedingLogin(loggedIn: Set<string>): { server: string; images: string[] }[] {
    const needed = new Map<string, Set<string>>();
    for (const images of Object.values(ImageUpdateChecker.instance?.report().stacks ?? {})) {
        for (const item of images) {
            if (!item.needsLogin) {
                continue;
            }
            const server = normalizeServer(parseImageRef(item.image).registry);
            // A login that is there but refused shows on its own row
            if (loggedIn.has(server)) {
                continue;
            }
            const list = needed.get(server) ?? new Set<string>();
            list.add(item.image);
            needed.set(server, list);
        }
    }
    return [ ...needed ].map(([ server, images ]) => ({
        server,
        images: [ ...images ].sort(),
    })).sort((a, b) => a.server.localeCompare(b.server));
}

/** Settings → Registries, per host (each agent answers for its own logins) */
export class RegistrySocketHandler extends AgentSocketHandler {
    create(socket : HoutamaSocket, server : HoutamaServer, agentSocket : AgentSocket) {

        // Logins of this host, where Docker keeps them, and registries that want one
        agentSocket.on("registryList", async (callback) => {
            try {
                checkLogin(socket);
                const registries = await listRegistries();
                callbackResult({
                    ok: true,
                    registries,
                    configDir: dockerConfigDir(),
                    needsLogin: registriesNeedingLogin(new Set(registries.map(item => item.server))),
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // docker login; Docker checks the login with the registry first
        agentSocket.on("registryLogin", async (data : unknown, callback) => {
            try {
                checkLogin(socket);
                const { server: host, username, password } = (data ?? {}) as Record<string, unknown>;
                await loginRegistry(host, username, password);
                callbackResult({
                    ok: true,
                    msg: "registryLoggedIn",
                    msgi18n: true,
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // docker logout
        agentSocket.on("registryLogout", async (host : unknown, callback) => {
            try {
                checkLogin(socket);
                await logoutRegistry(host);
                callbackResult({
                    ok: true,
                    msg: "registryLoggedOut",
                    msgi18n: true,
                }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        // Check the stored login against the registry's API
        agentSocket.on("registryTest", async (host : unknown, callback) => {
            try {
                checkLogin(socket);
                callbackResult(await testRegistry(host), callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });
    }
}
