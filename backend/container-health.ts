/**
 * How the containers of this host are doing, for the home dashboard:
 * healthcheck states, containers that keep restarting, and containers close
 * to their memory limit. Only shown in the UI; nothing is sent anywhere.
 *
 * - Healthcheck: State.Health from `docker inspect`, with the output of the
 *   last check, so an unhealthy container says why.
 * - Restarts: "die" events of the last hour (`docker events`), counted per
 *   container from the time it was created, so a redeploy does not count.
 * - Memory: the newest `docker stats` sample (StatsHistory) against the limit
 *   set for the container (HostConfig.Memory); containers without a limit
 *   are not checked.
 */
import childProcessAsync from "promisify-child-process";
import { listContainers } from "./host-overview";
import { StatsHistory } from "./stack-details";
import { log } from "./log";

/** "Keeps restarting": this many restarts in the last hour */
export const RESTART_THRESHOLD = 3;
/** "Near its memory limit": from this share of the limit */
export const MEMORY_THRESHOLD = 0.9;
const HOUR_S = 60 * 60;
/** Answers are reused for this long, so several open dashboards ask Docker once */
const CACHE_MS = 15 * 1000;

export type HealthIssue = "unhealthy" | "restarts" | "memory";

export interface ContainerHealth {
    name: string;
    /** Compose project, "" for containers not made by compose */
    project: string;
    service: string;
    /** running, restarting, paused, … */
    state: string;
    /** healthy, unhealthy, starting, or "" without a healthcheck */
    health: string;
    /** Output of the last healthcheck, cut to 300 characters */
    healthOutput: string;
    /** Checks failed in a row */
    failingStreak: number;
    /** Restarts in the last hour */
    restartsLastHour: number;
    /** Restarts since the container was created */
    restartCount: number;
    /** Memory in use, bytes; undefined without a sample */
    memoryBytes?: number;
    /** Memory limit, bytes; 0 for none */
    memoryLimit: number;
    issues: HealthIssue[];
}

export interface HealthReport {
    containers: ContainerHealth[];
    /** Containers by healthcheck state, running ones only */
    healthchecks: {
        healthy: number;
        unhealthy: number;
        starting: number;
        none: number;
    };
    thresholds: {
        restarts: number;
        memory: number;
    };
    checkedAt: string;
}

interface Inspected {
    created: number;
    restartCount: number;
    health: string;
    healthOutput: string;
    failingStreak: number;
    memoryLimit: number;
}

let cache: { at: number; report: HealthReport } | undefined;
let running: Promise<HealthReport> | undefined;

/**
 * What `docker inspect` says about some containers
 * @param names Container names
 * @returns Per name
 */
async function inspect(names: string[]): Promise<Map<string, Inspected>> {
    const result = new Map<string, Inspected>();
    if (names.length === 0) {
        return result;
    }
    try {
        const res = await childProcessAsync.spawn("docker", [ "inspect", ...names ], {
            encoding: "utf-8",
            maxBuffer: 32 * 1024 * 1024,
        });
        const list = JSON.parse(res.stdout?.toString() || "[]");
        if (!Array.isArray(list)) {
            return result;
        }
        for (const obj of list) {
            const checks = obj.State?.Health?.Log;
            const last = Array.isArray(checks) && checks.length > 0 ? checks[checks.length - 1] : undefined;
            const created = Date.parse(String(obj.Created ?? ""));
            result.set(String(obj.Name ?? "").replace(/^\//, ""), {
                created: Number.isFinite(created) ? Math.floor(created / 1000) : 0,
                restartCount: Number(obj.RestartCount ?? 0) || 0,
                health: String(obj.State?.Health?.Status ?? ""),
                healthOutput: String(last?.Output ?? "").trim().slice(0, 300),
                failingStreak: Number(obj.State?.Health?.FailingStreak ?? 0) || 0,
                memoryLimit: Number(obj.HostConfig?.Memory ?? 0) || 0,
            });
        }
    } catch (e) {
        log.debug("containerHealth", e);
    }
    return result;
}

/**
 * When containers stopped ("die") during the last hour
 * @param now Unix seconds
 * @returns Event times (unix seconds) per container name
 */
async function diesLastHour(now: number): Promise<Map<string, number[]>> {
    const result = new Map<string, number[]>();
    try {
        const res = await childProcessAsync.spawn("docker", [
            "events",
            "--since", String(now - HOUR_S),
            "--until", String(now),
            "--filter", "type=container",
            "--filter", "event=die",
            "--format", "{{json .}}",
        ], {
            encoding: "utf-8",
            timeout: 15 * 1000,
            maxBuffer: 16 * 1024 * 1024,
        });
        for (const line of (res.stdout?.toString() ?? "").split("\n")) {
            if (line.trim() === "") {
                continue;
            }
            try {
                const event = JSON.parse(line);
                const name = String(event.Actor?.Attributes?.name ?? "");
                const time = Number(event.time ?? 0);
                if (name && time > 0) {
                    result.set(name, [ ...(result.get(name) ?? []), time ]);
                }
            } catch (e) {
                // Not JSON
            }
        }
    } catch (e) {
        log.debug("containerHealth", e);
    }
    return result;
}

/**
 * Check the containers of this host now
 * @returns Report
 */
async function check(): Promise<HealthReport> {
    const now = Math.floor(Date.now() / 1000);
    // Containers that are meant to run; one-off jobs that finished are left out
    const containers = (await listContainers()).filter(container => [ "running", "restarting", "paused" ].includes(container.state));
    const names = containers.map(container => container.name);
    const [ inspected, dies ] = await Promise.all([ inspect(names), diesLastHour(now) ]);
    const samples = StatsHistory.instance.of(names);

    const healthchecks = {
        healthy: 0,
        unhealthy: 0,
        starting: 0,
        none: 0,
    };
    const list: ContainerHealth[] = containers.map((container) => {
        const info = inspected.get(container.name);
        const health = info?.health || container.health;
        if (container.state === "running") {
            if (health === "healthy" || health === "unhealthy" || health === "starting") {
                healthchecks[health]++;
            } else {
                healthchecks.none++;
            }
        }
        // Only the stops of this container, not of one it replaced
        const restartsLastHour = (dies.get(container.name) ?? []).filter(time => time >= (info?.created ?? 0)).length;
        const last = samples[container.name]?.at(-1);
        const memoryBytes = last ? last[2] : undefined;
        const memoryLimit = info?.memoryLimit ?? 0;

        const issues: HealthIssue[] = [];
        if (health === "unhealthy") {
            issues.push("unhealthy");
        }
        if (restartsLastHour >= RESTART_THRESHOLD) {
            issues.push("restarts");
        }
        if (memoryLimit > 0 && memoryBytes !== undefined && memoryBytes >= memoryLimit * MEMORY_THRESHOLD) {
            issues.push("memory");
        }
        return {
            name: container.name,
            project: container.project,
            service: container.service,
            state: container.state,
            health,
            healthOutput: health === "unhealthy" ? info?.healthOutput ?? "" : "",
            failingStreak: info?.failingStreak ?? 0,
            restartsLastHour,
            restartCount: info?.restartCount ?? 0,
            memoryBytes,
            memoryLimit,
            issues,
        };
    });

    return {
        containers: list.sort((a, b) => b.issues.length - a.issues.length || a.name.localeCompare(b.name)),
        healthchecks,
        thresholds: {
            restarts: RESTART_THRESHOLD,
            memory: MEMORY_THRESHOLD,
        },
        checkedAt: new Date(now * 1000).toISOString(),
    };
}

/**
 * The health of this host's containers, at most CACHE_MS old
 * @returns Report
 */
export async function containerHealth(): Promise<HealthReport> {
    if (cache && Date.now() - cache.at < CACHE_MS) {
        return cache.report;
    }
    if (!running) {
        running = check().then((report) => {
            cache = {
                at: Date.now(),
                report,
            };
            return report;
        }).finally(() => {
            running = undefined;
        });
    }
    return running;
}
