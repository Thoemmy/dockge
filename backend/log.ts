/* eslint-disable camelcase */
// Console colors
// https://stackoverflow.com/questions/9781218/how-to-change-node-jss-console-font-color
import { intHash, isDev } from "../common/util-common";
import dayjs from "dayjs";
import { envSetting } from "./env";
import { inspect } from "util";
import { maskSecrets } from "./mask";

/** A line of Kontama's own log, as the logs page shows it */
export interface ServerLogLine {
    id: number;
    time: string;
    level: string;
    module: string;
    message: string;
}

/** The newest lines are kept in memory, for the logs page (empty after a restart) */
const LOG_BUFFER_SIZE = 5000;
const logBuffer: ServerLogLine[] = [];
let nextLogId = 1;

/**
 * Keep a line for the logs page, secrets masked
 * @param level Level
 * @param module Module
 * @param msg Message
 */
function keepLine(level: string, module: string, msg: unknown) {
    let text: string;
    if (typeof msg === "string") {
        text = msg;
    } else if (msg instanceof Error) {
        text = msg.stack ?? msg.message;
    } else {
        text = inspect(msg, { depth: 3,
            breakLength: 120 });
    }
    logBuffer.push({
        id: nextLogId++,
        time: new Date().toISOString(),
        level,
        module,
        message: maskSecrets(text.length > 8000 ? text.slice(0, 7999) + "…" : text),
    });
    if (logBuffer.length > LOG_BUFFER_SIZE) {
        logBuffer.splice(0, logBuffer.length - LOG_BUFFER_SIZE);
    }
}

export const SERVER_LOG_LEVELS = [ "DEBUG", "INFO", "WARN", "ERROR" ];

/** A query of the server log */
export interface ServerLogQuery {
    /** Lines after this ID (live), newest first otherwise */
    after?: number;
    /** Lines before this ID, for "load more" */
    before?: number;
    limit?: number;
    /** The lowest level shown */
    level?: string;
    module?: string;
    search?: string;
}

/**
 * A query from the client, checked
 * @param input What the client sent
 * @returns Query
 */
export function serverLogQuery(input: unknown): ServerLogQuery {
    const q = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
    const id = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : undefined;
    return {
        after: id(q.after),
        before: id(q.before),
        limit: typeof q.limit === "number" ? Math.max(1, Math.min(Math.floor(q.limit), 1000)) : 200,
        level: SERVER_LOG_LEVELS.includes(String(q.level)) ? String(q.level) : undefined,
        module: typeof q.module === "string" && q.module !== "" ? q.module.toUpperCase().slice(0, 64) : undefined,
        search: typeof q.search === "string" && q.search.trim() !== "" ? q.search.trim().toLowerCase().slice(0, 200) : undefined,
    };
}

/**
 * Lines of the server log, newest first, with filters
 * @param query Filters and where to start
 * @returns Lines, whether older ones exist, the modules seen, the newest ID and how many are kept at most
 */
export function serverLogPage(query: ServerLogQuery): { lines: ServerLogLine[]; hasMore: boolean; modules: string[]; lastId: number; bufferSize: number } {
    const minLevel = query.level ? SERVER_LOG_LEVELS.indexOf(query.level) : 0;
    const limit = query.limit ?? 200;
    const lines: ServerLogLine[] = [];
    let hasMore = false;
    for (let i = logBuffer.length - 1; i >= 0; i--) {
        const line = logBuffer[i];
        if (query.after !== undefined && line.id <= query.after) {
            break;
        }
        if (query.before !== undefined && line.id >= query.before) {
            continue;
        }
        if (SERVER_LOG_LEVELS.indexOf(line.level) < minLevel
            || (query.module && line.module !== query.module)
            || (query.search && !line.message.toLowerCase().includes(query.search) && !line.module.toLowerCase().includes(query.search))) {
            continue;
        }
        if (lines.length >= limit) {
            hasMore = true;
            break;
        }
        lines.push(line);
    }
    return {
        lines,
        hasMore,
        modules: [ ...new Set(logBuffer.map(line => line.module)) ].sort(),
        lastId: nextLogId - 1,
        bufferSize: LOG_BUFFER_SIZE,
    };
}

export const CONSOLE_STYLE_Reset = "\x1b[0m";
export const CONSOLE_STYLE_Bright = "\x1b[1m";
export const CONSOLE_STYLE_Dim = "\x1b[2m";
export const CONSOLE_STYLE_Underscore = "\x1b[4m";
export const CONSOLE_STYLE_Blink = "\x1b[5m";
export const CONSOLE_STYLE_Reverse = "\x1b[7m";
export const CONSOLE_STYLE_Hidden = "\x1b[8m";

export const CONSOLE_STYLE_FgBlack = "\x1b[30m";
export const CONSOLE_STYLE_FgRed = "\x1b[31m";
export const CONSOLE_STYLE_FgGreen = "\x1b[32m";
export const CONSOLE_STYLE_FgYellow = "\x1b[33m";
export const CONSOLE_STYLE_FgBlue = "\x1b[34m";
export const CONSOLE_STYLE_FgMagenta = "\x1b[35m";
export const CONSOLE_STYLE_FgCyan = "\x1b[36m";
export const CONSOLE_STYLE_FgWhite = "\x1b[37m";
export const CONSOLE_STYLE_FgGray = "\x1b[90m";
export const CONSOLE_STYLE_FgOrange = "\x1b[38;5;208m";
export const CONSOLE_STYLE_FgLightGreen = "\x1b[38;5;119m";
export const CONSOLE_STYLE_FgLightBlue = "\x1b[38;5;117m";
export const CONSOLE_STYLE_FgViolet = "\x1b[38;5;141m";
export const CONSOLE_STYLE_FgBrown = "\x1b[38;5;130m";
export const CONSOLE_STYLE_FgPink = "\x1b[38;5;219m";

export const CONSOLE_STYLE_BgBlack = "\x1b[40m";
export const CONSOLE_STYLE_BgRed = "\x1b[41m";
export const CONSOLE_STYLE_BgGreen = "\x1b[42m";
export const CONSOLE_STYLE_BgYellow = "\x1b[43m";
export const CONSOLE_STYLE_BgBlue = "\x1b[44m";
export const CONSOLE_STYLE_BgMagenta = "\x1b[45m";
export const CONSOLE_STYLE_BgCyan = "\x1b[46m";
export const CONSOLE_STYLE_BgWhite = "\x1b[47m";
export const CONSOLE_STYLE_BgGray = "\x1b[100m";

const consoleModuleColors = [
    CONSOLE_STYLE_FgCyan,
    CONSOLE_STYLE_FgGreen,
    CONSOLE_STYLE_FgLightGreen,
    CONSOLE_STYLE_FgBlue,
    CONSOLE_STYLE_FgLightBlue,
    CONSOLE_STYLE_FgMagenta,
    CONSOLE_STYLE_FgOrange,
    CONSOLE_STYLE_FgViolet,
    CONSOLE_STYLE_FgBrown,
    CONSOLE_STYLE_FgPink,
];

const consoleLevelColors : Record<string, string> = {
    "INFO": CONSOLE_STYLE_FgCyan,
    "WARN": CONSOLE_STYLE_FgYellow,
    "ERROR": CONSOLE_STYLE_FgRed,
    "DEBUG": CONSOLE_STYLE_FgGray,
};

class Logger {

    /**
     * KONTAMA_HIDE_LOG=debug_monitor,info_monitor
     *
     * Example:
     *  [
     *     "debug_monitor",          // Hide all logs that level is debug and the module is monitor
     *     "info_monitor",
     *  ]
     */
    hideLog : Record<string, string[]> = {
        info: [],
        warn: [],
        error: [],
        debug: [],
    };

    /**
     *
     */
    constructor() {
        const hide = typeof process !== "undefined" ? envSetting("HIDE_LOG") : undefined;
        if (hide) {
            const list = hide.split(",").map(v => v.toLowerCase());

            for (const pair of list) {
                // split first "_" only
                const values = pair.split(/_(.*)/s);

                if (values.length >= 2) {
                    this.hideLog[values[0]].push(values[1]);
                }
            }

            this.debug("server", "KONTAMA_HIDE_LOG is set");
            this.debug("server", this.hideLog);
        }
    }

    /**
     * Write a message to the log
     * @param module The module the log comes from
     * @param msg Message to write
     * @param level Log level. One of INFO, WARN, ERROR, DEBUG or can be customized.
     */
    log(module: string, msg: unknown, level: string) {
        if (level === "DEBUG" && !isDev) {
            return;
        }

        if (this.hideLog[level] && this.hideLog[level].includes(module.toLowerCase())) {
            return;
        }

        module = module.toUpperCase();
        level = level.toUpperCase();

        let now;
        if (dayjs.tz) {
            now = dayjs.tz(new Date()).format();
        } else {
            now = dayjs().format();
        }

        if (level !== "DEBUG" || isDev) {
            keepLine(level, module, msg);
        }

        const levelColor = consoleLevelColors[level];
        const moduleColor = consoleModuleColors[intHash(module, consoleModuleColors.length)];

        let timePart = CONSOLE_STYLE_FgCyan + now + CONSOLE_STYLE_Reset;
        const modulePart = "[" + moduleColor + module + CONSOLE_STYLE_Reset + "]";
        const levelPart = levelColor + `${level}:` + CONSOLE_STYLE_Reset;

        if (level === "INFO") {
            console.info(timePart, modulePart, levelPart, msg);
        } else if (level === "WARN") {
            console.warn(timePart, modulePart, levelPart, msg);
        } else if (level === "ERROR") {
            let msgPart : unknown;
            if (typeof msg === "string") {
                msgPart = CONSOLE_STYLE_FgRed + msg + CONSOLE_STYLE_Reset;
            } else {
                msgPart = msg;
            }
            console.error(timePart, modulePart, levelPart, msgPart);
        } else if (level === "DEBUG") {
            if (isDev) {
                timePart = CONSOLE_STYLE_FgGray + now + CONSOLE_STYLE_Reset;
                let msgPart : unknown;
                if (typeof msg === "string") {
                    msgPart = CONSOLE_STYLE_FgGray + msg + CONSOLE_STYLE_Reset;
                } else {
                    msgPart = msg;
                }
                console.debug(timePart, modulePart, levelPart, msgPart);
            }
        } else {
            console.log(timePart, modulePart, msg);
        }
    }

    /**
     * Log an INFO message
     * @param module Module log comes from
     * @param msg Message to write
     */
    info(module: string, msg: unknown) {
        this.log(module, msg, "info");
    }

    /**
     * Log a WARN message
     * @param module Module log comes from
     * @param msg Message to write
     */
    warn(module: string, msg: unknown) {
        this.log(module, msg, "warn");
    }

    /**
     * Log an ERROR message
     * @param module Module log comes from
     * @param msg Message to write
     */
    error(module: string, msg: unknown) {
        this.log(module, msg, "error");
    }

    /**
     * Log a DEBUG message
     * @param module Module log comes from
     * @param msg Message to write
     */
    debug(module: string, msg: unknown) {
        this.log(module, msg, "debug");
    }

    /**
     * Log an exception as an ERROR
     * @param module Module log comes from
     * @param exception The exception to include
     * @param msg The message to write
     */
    exception(module: string, exception: unknown, msg: unknown) {
        let finalMessage = exception;

        if (msg) {
            finalMessage = `${msg}: ${exception}`;
        }

        this.log(module, finalMessage, "error");
    }
}

export const log = new Logger();
