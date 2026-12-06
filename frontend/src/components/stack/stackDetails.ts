/**
 * Uptime, restarts and CPU and memory of a stack's containers over the
 * last hour, 24 hours or 7 days (the agent event stackDetails,
 * backend/stack-details.ts).
 *
 * The services table and the Resources panel both read it: one request
 * every 30 seconds per open stack and range (every minute for the long
 * ranges), shared by everyone who uses it, and one more right after a
 * container changes state, so a restart shows at once.
 */
import { computed, getCurrentInstance, onBeforeUnmount, reactive, watch } from "vue";
import type { Ref } from "vue";
import type { StackContext } from "./context";
import { i18n } from "../../i18n";

/**
 * One sample: time (ms), CPU percent, memory bytes; for the 24 h and 7 d
 * ranges the averages of a block, then its CPU and memory peaks
 */
export type StatSample = [ number, number, number ] | [ number, number, number, number, number ];

/** How far back the charts go */
export type StatsRange = "1h" | "24h" | "7d";

export interface ContainerDetails {
    name: string;
    service: string;
    state: string;
    startedAt: string;
    finishedAt: string;
    restartCount: number;
    exitCode: number;
    health: string;
    image: string;
}

export interface StackDetailsData {
    containers: ContainerDetails[];
    history: Record<string, StatSample[]>;
    /** Seconds between two points: a sample, or a block */
    interval: number;
    range: StatsRange;
    loaded: boolean;
}

const POLL_MS = 30 * 1000;
/** The 24 h and 7 d points change every 5 minutes at most */
const POLL_LONG_MS = 60 * 1000;

interface Entry {
    data: StackDetailsData;
    users: number;
    timer?: ReturnType<typeof setTimeout>;
    busy: boolean;
}

const entries = reactive(new Map<string, Entry>());

/**
 * Details of the stack the page shows, kept up to date while the calling
 * component lives
 * @param ctx Stack page context
 * @returns Details and a refresh function
 */
export function useStackDetails(ctx: StackContext, range?: Ref<StatsRange>) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const root = getCurrentInstance()?.proxy?.$root as any;
    const key = computed(() => `${ctx.endpoint}\n${ctx.stack.name ?? ""}\n${range?.value ?? "1h"}`);

    /**
     * Ask the agent now, then again after POLL_MS
     * @param k Key of the stack
     */
    function load(k: string) {
        const entry = entries.get(k);
        if (!entry || entry.busy) {
            return;
        }
        const [ endpoint, name, which ] = k.split("\n");
        if (!name) {
            return;
        }
        clearTimeout(entry.timer);
        entry.busy = true;
        root.emitAgent(endpoint, "stackDetails", name, which, (res: { ok: boolean; details?: Omit<StackDetailsData, "loaded"> }) => {
            entry.busy = false;
            if (res.ok && res.details) {
                Object.assign(entry.data, res.details, { loaded: true });
            }
            if (entries.get(k) === entry && entry.users > 0) {
                entry.timer = setTimeout(() => load(k), which === "1h" ? POLL_MS : POLL_LONG_MS);
            }
        });
    }

    /**
     * Start using the details of a stack
     * @param k Key of the stack
     */
    function use(k: string) {
        let entry = entries.get(k);
        if (!entry) {
            entry = {
                data: {
                    containers: [],
                    history: {},
                    interval: 30,
                    range: "1h",
                    loaded: false,
                },
                users: 0,
                busy: false,
            };
            entries.set(k, entry);
        }
        entry.users++;
        if (entry.users === 1) {
            load(k);
        }
    }

    /**
     * Stop using them; the last user stops the polling
     * @param k Key of the stack
     */
    function release(k: string) {
        const entry = entries.get(k);
        if (!entry) {
            return;
        }
        entry.users--;
        if (entry.users <= 0) {
            clearTimeout(entry.timer);
            entries.delete(k);
        }
    }

    watch(key, (k, old) => {
        if (old !== undefined) {
            release(old);
        }
        use(k);
    }, { immediate: true });

    onBeforeUnmount(() => release(key.value));

    // A container started, stopped or restarted: its start time and restart count changed
    const states = computed(() => JSON.stringify(ctx.serviceStatusList));
    watch(states, (now, before) => {
        if (before !== undefined && before !== "{}" && now !== before) {
            load(key.value);
        }
    });

    const empty: StackDetailsData = {
        containers: [],
        history: {},
        interval: 30,
        range: "1h",
        loaded: false,
    };

    return {
        details: computed<StackDetailsData>(() => entries.get(key.value)?.data ?? empty),
        refresh: () => load(key.value),
    };
}

/**
 * A duration in its largest unit or two: "45 s", "12 min", "3 h 20 min", "2 d 4 h"
 * @param ms Milliseconds
 * @returns Text
 */
export function shortDuration(ms: number): string {
    const u = (key: string, n: number) => i18n.global.t(key, [ n ]);
    const s = Math.max(0, Math.floor(ms / 1000));
    if (s < 60) {
        return u("unitSeconds", s);
    }
    const min = Math.floor(s / 60);
    if (min < 60) {
        return u("unitMinutes", min);
    }
    const h = Math.floor(min / 60);
    if (h < 24) {
        return min % 60 ? `${u("unitHours", h)} ${u("unitMinutes", min % 60)}` : u("unitHours", h);
    }
    const d = Math.floor(h / 24);
    return h % 24 ? `${u("unitDays", d)} ${u("unitHours", h % 24)}` : u("unitDays", d);
}

/**
 * Date and time in the app's language
 * @param iso Time
 * @returns e.g. "5.12.2026, 14:03:11"
 */
export function localDateTime(iso: string | number | Date): string {
    return new Date(iso).toLocaleString(i18n.global.locale.value ?? i18n.global.locale);
}

/**
 * Bytes as memory is usually read: "842 MB", "1.1 GB"
 * @param bytes Bytes
 * @returns Text
 */
export function formatBytes(bytes: number): string {
    const units = [ "B", "KB", "MB", "GB", "TB" ];
    let value = bytes;
    let unit = 0;
    while (value >= 1000 && unit < units.length - 1) {
        value /= 1000;
        unit++;
    }
    const digits = value >= 100 || unit === 0 ? 0 : value >= 10 ? 1 : 2;
    return `${value.toFixed(digits)} ${units[unit]}`;
}
