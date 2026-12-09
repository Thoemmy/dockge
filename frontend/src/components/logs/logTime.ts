/**
 * Times on the logs page: local time beside UTC, entries grouped by local day.
 */

export const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The time in UTC: 2026-12-08 21:41:05
 * @param date Time
 * @returns Text
 */
export function utcText(date: Date): string {
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

/**
 * The local time zone, for the time column's header; "" when it is UTC anyway
 * @returns Zone name, e.g. Europe/Vienna
 */
export function localZone(): string {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
    return /^(Etc\/)?(UTC|GMT|Universal|Zulu)$/.test(zone) ? "" : zone;
}

export interface DayGroup<R> {
    key: string;
    title: string;
    subtitle: string;
    rows: R[];
}

/**
 * Entries grouped by local day, in the order given (newest first)
 * @param entries Entries, each with an ISO time
 * @param rowOf An entry as a row
 * @param t Translate (today, yesterday)
 * @param locale Locale for dates
 * @returns Groups: "Today" with the long date beside it, or the long date
 */
export function dayGroups<E extends { time: string }, R>(entries: E[], rowOf: (entry: E) => R, t: (key: string) => string, locale: string): DayGroup<R>[] {
    const today = new Date();
    const yesterday = new Date(today.getTime() - 864e5);
    const groups: DayGroup<R>[] = [];
    for (const entry of entries) {
        const date = new Date(entry.time);
        const key = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
        let group = groups[groups.length - 1];
        if (!group || group.key !== key) {
            const long = date.toLocaleDateString(locale, { weekday: "long",
                day: "numeric",
                month: "long",
                year: date.getFullYear() === today.getFullYear() ? undefined : "numeric" });
            const named = date.toDateString() === today.toDateString() ? t("today")
                : date.toDateString() === yesterday.toDateString() ? t("yesterday") : "";
            group = { key,
                title: named || long,
                subtitle: named ? long : "",
                rows: [] };
            groups.push(group);
        }
        group.rows.push(rowOf(entry));
    }
    return groups;
}
