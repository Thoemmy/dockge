import { AgentSocketHandler } from "../agent-socket-handler";
import { KontamaServer } from "../kontama-server";
import { callbackError, callbackResult, checkLogin, KontamaSocket } from "../util-server";
import { AgentSocket } from "../../common/agent-socket";
import { imagePins, JobScheduler, setImagePin } from "../jobs";

/** Scheduled jobs and pinned images, per host (each agent runs its own jobs) */
export class JobSocketHandler extends AgentSocketHandler {
    create(socket : KontamaSocket, server : KontamaServer, agentSocket : AgentSocket) {
        /**
         * One event: check the login, answer with the result's fields
         * @param event Event name
         * @param fn Work, returns the answer's fields
         */
        const on = (event : string, fn : (...args : unknown[]) => Promise<object>) => {
            agentSocket.on(event, async (...args : unknown[]) => {
                const callback = args.pop();
                try {
                    checkLogin(socket);
                    callbackResult({
                        ok: true,
                        ...await fn(...args),
                    }, callback);
                } catch (e) {
                    callbackError(e, callback);
                }
            });
        };

        on("listJobs", () => JobScheduler.instance.list());
        on("saveJob", async (id, job) => ({ job: await JobScheduler.instance.save(id, job) }));
        on("setJobEnabled", async (id, enabled) => ({ job: await JobScheduler.instance.setEnabled(id, enabled) }));
        on("deleteJob", async (id) => {
            await JobScheduler.instance.remove(id);
            return {};
        });
        on("runJob", async (id) => ({ job: await JobScheduler.instance.runNow(id) }));

        on("imagePins", async () => ({ pins: await imagePins() }));
        on("setImagePin", async (ref, pinned) => {
            await setImagePin(ref, pinned === true);
            return { pins: await imagePins() };
        });
    }
}
