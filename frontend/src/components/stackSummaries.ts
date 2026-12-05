/**
 * One-line summaries for the stacks list on phones: how many containers of
 * a running stack are up, and their CPU.
 *
 * Built from the same socket events as the stack page (serviceStatusList per
 * stack, dockerStats per host), fetched when the list opens: a few stacks at
 * a time, and at most every 30 seconds per stack, since each request runs
 * `docker compose ps` on its host.
 */
import { reactive } from "vue";
import { cpuPercent, isUp } from "./stack/services";
import type { ContainerStats, ContainerStatus } from "./stack/services";

export interface StackSummary {
    /** Containers `docker compose ps` lists (it lists running ones) */
    containers: number;
    /** Of those, running or healthy */
    up: number;
    /** Total CPU, 100 = one core; undefined without stats */
    cpu: number | undefined;
}

/** A stack as the list has it */
interface ListStack {
    name: string;
    endpoint?: string;
    status?: number;
    isManagedByDockge?: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Root = any;

/** How long a summary is fresh */
const MAX_AGE = 30_000;
/** Requests in flight at once */
const CONCURRENCY = 3;

/** Summaries by stack key (name + "_" + endpoint, as completeStackList) */
export const stackSummaries = reactive<Record<string, StackSummary>>({});
const fetchedAt: Record<string, number> = {};

/**
 * The key of a stack in completeStackList
 * @param stack Stack
 * @returns Key
 */
export function stackKey(stack: ListStack): string {
    return stack.name + "_" + (stack.endpoint ?? "");
}

/**
 * Emit an agent event and wait for its answer
 * @param root Root component (has emitAgent)
 * @param endpoint Agent endpoint
 * @param event Event name
 * @param args Arguments before the callback
 * @returns The answer
 */
function request(root: Root, endpoint: string, event: string, ...args: unknown[]): Promise<{ ok: boolean; [key: string]: unknown }> {
    return new Promise((resolve) => {
        root.emitAgent(endpoint, event, ...args, resolve);
    });
}

/**
 * Fetch summaries for the running stacks among these that have none or an old one
 * @param root Root component
 * @param stacks Stacks of the list
 * @param running Status value of a running stack
 */
export async function refreshStackSummaries(root: Root, stacks: ListStack[], running: number): Promise<void> {
    const now = Date.now();
    const due = stacks.filter(stack => stack.isManagedByDockge && stack.status === running && now - (fetchedAt[stackKey(stack)] ?? 0) > MAX_AGE);
    if (due.length === 0) {
        return;
    }
    for (const stack of due) {
        fetchedAt[stackKey(stack)] = now;
    }

    // One docker stats per host
    const endpoints = [ ...new Set(due.map(stack => stack.endpoint ?? "")) ];
    const statsByEndpoint: Record<string, Record<string, ContainerStats>> = {};
    const statsDone = Promise.all(endpoints.map(async (endpoint) => {
        const res = await request(root, endpoint, "dockerStats");
        statsByEndpoint[endpoint] = res.ok ? res.dockerStats as Record<string, ContainerStats> : {};
    }));

    const queue = [ ...due ];
    const worker = async () => {
        for (let stack = queue.shift(); stack; stack = queue.shift()) {
            const endpoint = stack.endpoint ?? "";
            const res = await request(root, endpoint, "serviceStatusList", stack.name);
            if (!res.ok) {
                continue;
            }
            const containers = Object.values(res.serviceStatusList as Record<string, ContainerStatus[]>).flat();
            await statsDone;
            const stats = containers.map(container => statsByEndpoint[endpoint]?.[container.name]).filter((stat): stat is ContainerStats => !!stat);
            stackSummaries[stackKey(stack)] = {
                containers: containers.length,
                up: containers.filter(container => isUp(container.status)).length,
                cpu: cpuPercent(stats),
            };
        }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
}
