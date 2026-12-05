/**
 * What the stack page shows beyond `docker compose ps`: when each container
 * started and how often it restarted (from `docker inspect`), and its CPU
 * and memory over the last hour.
 *
 * The history is sampled here every 30 seconds whether or not anyone looks,
 * so the charts are filled when a stack page opens. It lives in memory only:
 * after a restart of Dockge it starts empty.
 */
import childProcessAsync from "promisify-child-process";
import { log } from "./log";

/** Seconds between two samples */
export const SAMPLE_INTERVAL = 30;
/** How long samples are kept */
const HISTORY_SECONDS = 60 * 60;

/** One sample: time (ms), CPU percent, memory bytes */
export type StatSample = [ number, number, number ];

export interface ContainerDetails {
    name: string;
    /** com.docker.compose.service */
    service: string;
    /** running, exited, restarting, paused, created, dead */
    state: string;
    /** ISO time, "" when it never started */
    startedAt: string;
    /** ISO time of the last stop, "" when it never stopped */
    finishedAt: string;
    restartCount: number;
    exitCode: number;
    /** healthy, unhealthy, starting, or "" without a healthcheck */
    health: string;
    image: string;
}

export interface StackDetails {
    containers: ContainerDetails[];
    /** Samples per container name, oldest first */
    history: Record<string, StatSample[]>;
    interval: number;
}

const UNITS : Record<string, number> = {
    B: 1,
    KB: 1e3,
    MB: 1e6,
    GB: 1e9,
    TB: 1e12,
    KIB: 1024,
    MIB: 1024 ** 2,
    GIB: 1024 ** 3,
    TIB: 1024 ** 4,
};

/**
 * Bytes of a size as docker stats prints it ("842MiB")
 * @param text Size
 * @returns Bytes, 0 when unreadable
 */
export function parseBytes(text : string | undefined) : number {
    const match = text?.trim().match(/^([\d.]+)\s*([a-z]+)$/i);
    if (!match) {
        return 0;
    }
    return parseFloat(match[1]) * (UNITS[match[2].toUpperCase()] ?? 0);
}

/**
 * Docker's zero time for "never" as ""
 * @param time ISO time
 * @returns Time or ""
 */
function realTime(time : unknown) : string {
    return typeof time === "string" && !time.startsWith("0001-") ? time : "";
}

/** CPU and memory of every container over the last hour */
export class StatsHistory {
    static readonly instance = new StatsHistory();

    protected samples = new Map<string, StatSample[]>();
    protected timer? : NodeJS.Timeout;
    protected running = false;

    /** Sample now and every SAMPLE_INTERVAL seconds */
    start() {
        if (this.timer) {
            return;
        }
        this.sample();
        this.timer = setInterval(() => this.sample(), SAMPLE_INTERVAL * 1000);
    }

    stop() {
        clearInterval(this.timer);
        this.timer = undefined;
    }

    /** Take one sample of all running containers */
    async sample() {
        if (this.running) {
            return;
        }
        this.running = true;
        try {
            const res = await childProcessAsync.spawn("docker", [ "stats", "--no-stream", "--format", "json" ], {
                encoding: "utf-8",
            });
            this.add(Date.now(), (res.stdout?.toString() ?? "").split("\n"));
        } catch (e) {
            log.debug("statsHistory", e);
        } finally {
            this.running = false;
        }
    }

    /**
     * Store the lines of one `docker stats` run
     * @param now Time of the sample
     * @param lines JSON lines
     */
    add(now : number, lines : string[]) {
        for (const line of lines) {
            if (line.trim() === "") {
                continue;
            }
            try {
                const stat = JSON.parse(line);
                const name = String(stat.Name ?? "");
                if (!name) {
                    continue;
                }
                const cpu = parseFloat(String(stat.CPUPerc ?? "").replace("%", "")) || 0;
                const memory = parseBytes(String(stat.MemUsage ?? "").split("/")[0]);
                const list = this.samples.get(name) ?? [];
                list.push([ now, Math.round(cpu * 100) / 100, Math.round(memory) ]);
                this.samples.set(name, list);
            } catch (e) {
                // Not JSON
            }
        }
        // Forget old samples, and containers gone for an hour
        const oldest = now - HISTORY_SECONDS * 1000;
        for (const [ name, list ] of this.samples) {
            const start = list.findIndex(sample => sample[0] >= oldest);
            if (start === -1) {
                this.samples.delete(name);
            } else if (start > 0) {
                list.splice(0, start);
            }
        }
    }

    /**
     * Samples of some containers
     * @param names Container names
     * @returns Samples per name
     */
    of(names : string[]) : Record<string, StatSample[]> {
        const result : Record<string, StatSample[]> = {};
        for (const name of names) {
            result[name] = this.samples.get(name) ?? [];
        }
        return result;
    }
}

/**
 * The containers of a compose project, with what `docker inspect` says
 * @param project Compose project (the stack name)
 * @returns Containers, sorted by name
 */
export async function inspectProject(project : string) : Promise<ContainerDetails[]> {
    try {
        const ids = await childProcessAsync.spawn("docker", [ "ps", "-a", "-q", "--no-trunc", "--filter", `label=com.docker.compose.project=${project}` ], {
            encoding: "utf-8",
        });
        const idList = (ids.stdout?.toString() ?? "").split("\n").map(id => id.trim()).filter(id => id !== "");
        if (idList.length === 0) {
            return [];
        }
        const res = await childProcessAsync.spawn("docker", [ "inspect", ...idList ], {
            encoding: "utf-8",
            maxBuffer: 32 * 1024 * 1024,
        });
        const list = JSON.parse(res.stdout?.toString() || "[]");
        if (!Array.isArray(list)) {
            return [];
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return list.map((obj : any) : ContainerDetails => ({
            name: String(obj.Name ?? "").replace(/^\//, ""),
            service: String(obj.Config?.Labels?.["com.docker.compose.service"] ?? ""),
            state: String(obj.State?.Status ?? ""),
            startedAt: realTime(obj.State?.StartedAt),
            finishedAt: realTime(obj.State?.FinishedAt),
            restartCount: Number(obj.RestartCount ?? 0),
            exitCode: Number(obj.State?.ExitCode ?? 0),
            health: String(obj.State?.Health?.Status ?? ""),
            image: String(obj.Config?.Image ?? ""),
        })).sort((a, b) => a.name.localeCompare(b.name));
    } catch (e) {
        log.debug("inspectProject", e);
        return [];
    }
}

/**
 * Containers and their history for the stack page
 * @param project Compose project (the stack name)
 * @returns Details
 */
export async function getStackDetails(project : string) : Promise<StackDetails> {
    const containers = await inspectProject(project);
    return {
        containers,
        history: StatsHistory.instance.of(containers.map(container => container.name)),
        interval: SAMPLE_INTERVAL,
    };
}
