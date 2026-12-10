import { SocketHandler } from "../socket-handler.js";
import { KontamaServer } from "../kontama-server";
import { callbackError, callbackResult, checkLogin, KontamaSocket } from "../util-server";
import { addUser, deleteUser, listUsers, resetUserPassword, updateUser } from "../users";
import { recordAudit } from "../audit";

/** Users (Settings → Users); admins only, see permissions.ts */
export class UserSocketHandler extends SocketHandler {
    create(socket : KontamaSocket, server : KontamaServer) {

        socket.on("userList", async (callback : unknown) => {
            try {
                checkLogin(socket);
                callbackResult({ ok: true,
                    users: await listUsers(),
                    selfId: socket.userID }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        socket.on("addUser", async (data : unknown, callback : unknown) => {
            try {
                checkLogin(socket);
                const user = await addUser(data);
                recordAudit({ action: "user_added",
                    socket,
                    ok: true,
                    target: user.username,
                    detail: { role: user.role } });
                callbackResult({ ok: true,
                    msg: "userAdded",
                    msgi18n: true,
                    user }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        socket.on("updateUser", async (id : unknown, changes : unknown, callback : unknown) => {
            try {
                checkLogin(socket);
                const { before, after } = await updateUser(socket.userID, id, changes);
                if (before.role !== after.role || before.active !== after.active) {
                    recordAudit({ action: "user_updated",
                        socket,
                        ok: true,
                        target: after.username,
                        detail: {
                            ...(before.role !== after.role ? { role: { before: before.role,
                                after: after.role } } : {}),
                            ...(before.active !== after.active ? { active: { before: before.active,
                                after: after.active } } : {}),
                        } });
                    if (!after.active) {
                        server.disconnectAllSocketClients(after.id);
                    } else {
                        server.setUserRole(after.id, after.role);
                    }
                }
                callbackResult({ ok: true,
                    user: after }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        socket.on("resetUserPassword", async (id : unknown, password : unknown, callback : unknown) => {
            try {
                checkLogin(socket);
                const user = await resetUserPassword(id, password);
                // Their sessions end: tokens are tied to the password
                server.disconnectAllSocketClients(user.id, socket.id);
                recordAudit({ action: "user_password_reset",
                    socket,
                    ok: true,
                    target: user.username });
                callbackResult({ ok: true,
                    msg: "userPasswordSet",
                    msgi18n: true }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });

        socket.on("deleteUser", async (id : unknown, callback : unknown) => {
            try {
                checkLogin(socket);
                const user = await deleteUser(socket.userID, id);
                server.disconnectAllSocketClients(user.id);
                recordAudit({ action: "user_removed",
                    socket,
                    ok: true,
                    target: user.username });
                callbackResult({ ok: true,
                    msg: "userRemoved",
                    msgi18n: true }, callback);
            } catch (e) {
                callbackError(e, callback);
            }
        });
    }
}
