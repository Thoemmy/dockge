<template>
    <div class="activity-page">
        <header class="activity-page__head">
            <div class="activity-page__heading">
                <h1 class="dk-page-title activity-page__title">{{ $t("activityLog") }}</h1>
                <p class="activity-page__lead">{{ $t("activityLead") }}</p>
            </div>
            <div class="activity-page__actions">
                <DkButton id="activity-export" size="sm" variant="outline-neutral" icon="download" :disabled="entries.length === 0" @click="exportCsv">{{ $t("activityExport") }}</DkButton>
                <DkButton size="sm" variant="outline-neutral" icon="rotate" :title="$t('activityRefresh')" :aria-label="$t('activityRefresh')" :loading="loading" @click="reload" />
            </div>
        </header>

        <section class="dk-panel activity-page__panel">
            <div class="activity-toolbar">
                <div class="activity-toolbar__search">
                    <font-awesome-icon icon="search" class="activity-toolbar__search-icon" aria-hidden="true" />
                    <label class="visually-hidden" for="activity-search">{{ $t("activitySearch") }}</label>
                    <input id="activity-search" v-model="search" type="search" class="form-control form-control-sm" :placeholder="$t('activitySearch')" autocomplete="off">
                </div>
                <div class="activity-toolbar__selects">
                    <label class="visually-hidden" for="activity-stack">{{ $t("activityFilterStack") }}</label>
                    <select id="activity-stack" v-model="stack" class="form-select form-select-sm">
                        <option value="">{{ $t("activityAllStacks") }}</option>
                        <option v-for="name in stacks" :key="name" :value="name">{{ name }}</option>
                    </select>
                    <template v-if="endpoints.length > 1">
                        <label class="visually-hidden" for="activity-host">{{ $t("activityFilterHost") }}</label>
                        <select id="activity-host" v-model="host" class="form-select form-select-sm">
                            <option value="*">{{ $t("activityAllHosts") }}</option>
                            <option v-for="endpoint in endpoints" :key="endpoint" :value="endpoint">{{ hostName(endpoint) }}</option>
                        </select>
                    </template>
                </div>
                <div class="activity-kinds" role="group" :aria-label="$t('activityFilterKind')">
                    <button
                        v-for="kind in KIND_CHIPS" :id="`activity-kind-${kind || 'all'}`" :key="kind" type="button"
                        class="activity-kinds__chip" :aria-pressed="category === kind"
                        @click="category = kind"
                    >
                        <font-awesome-icon v-if="kind" :icon="KIND_ICONS[kind]" aria-hidden="true" />
                        {{ kind ? $t(`activityKind_${kind}`) : $t("activityAllKinds") }}
                    </button>
                </div>
            </div>

            <p v-if="loading && entries.length === 0" class="activity-page__empty">{{ $t("loading") }}</p>
            <div v-else-if="entries.length === 0" class="activity-page__empty">
                <font-awesome-icon icon="list" class="activity-page__empty-icon" aria-hidden="true" />
                <p>{{ filtered ? $t("activityNoMatch") : $t("noActivity") }}</p>
            </div>
            <div v-else class="activity-table" :class="{ 'activity-table--host': showHost }" role="table" :aria-label="$t('activityLog')">
                <div class="activity-table__head" role="row">
                    <span role="columnheader">{{ $t("activityColTime") }} <span v-if="zone" class="activity-table__zone">{{ zone }}</span></span>
                    <span role="columnheader">{{ $t("activityColEvent") }}</span>
                    <span role="columnheader">{{ $t("activityColUser") }}</span>
                    <span v-if="showHost" role="columnheader" class="activity-table__host-head">{{ $t("activityColHost") }}</span>
                    <span role="columnheader" class="activity-table__utc-head">UTC</span>
                </div>
                <div v-for="day in days" :key="day.key" class="activity-day" role="rowgroup" :data-day="day.key">
                    <div class="activity-day__title" role="row">
                        <span role="cell">
                            <strong>{{ day.title }}</strong>
                            <span v-if="day.subtitle" class="activity-day__date">{{ day.subtitle }}</span>
                            <span class="activity-day__count">{{ $t("activityCount", day.rows.length) }}</span>
                        </span>
                    </div>
                    <div
                        v-for="row in day.rows" :key="row.key" class="activity-row" :class="`activity-row--${row.tone}`"
                        role="row" :data-kind="row.kind" :data-action="row.action"
                    >
                        <time role="cell" class="activity-row__time" :datetime="row.time" :title="row.localFull">{{ row.localTime }}</time>
                        <span role="cell" class="activity-row__event">
                            <span class="activity-row__icon" :class="`activity-row__icon--${row.tone}`" :title="$t(`activityKind_${row.kind}`)">
                                <font-awesome-icon :icon="row.icon" aria-hidden="true" />
                            </span>
                            <span class="activity-row__text">
                                <router-link v-if="row.stack" :to="row.to" class="activity-row__stack">{{ row.stack }}</router-link>
                                {{ row.words }}
                                <code v-if="row.detail" class="activity-row__detail" :title="row.detail">{{ row.detail }}</code>
                            </span>
                        </span>
                        <span role="cell" class="activity-row__user" :class="{ 'activity-row__user--system': !row.user }">
                            <span class="activity-row__avatar" aria-hidden="true">
                                <font-awesome-icon v-if="!row.user" icon="server" />
                                <template v-else>{{ row.user.charAt(0).toUpperCase() }}</template>
                            </span>
                            <span class="activity-row__user-name">{{ row.user || $t("activitySystem") }}</span>
                        </span>
                        <span v-if="showHost" role="cell" class="activity-row__host">{{ hostName(row.endpoint) }}</span>
                        <time role="cell" class="activity-row__utc" :datetime="row.time">{{ row.utc }}</time>
                    </div>
                </div>
            </div>

            <div v-if="hasMore" class="activity-page__more">
                <DkButton id="activity-more" size="sm" variant="outline-neutral" icon="chevron-down" :loading="loading" @click="loadMore">{{ $t("activityLoadMore") }}</DkButton>
            </div>
            <p v-else-if="entries.length > 0" class="activity-page__end">{{ $t("activityEnd") }}</p>
        </section>
    </div>
</template>

<script setup lang="ts">
/**
 * The activity log of all hosts: what users did, stacks that stopped by
 * themselves, Git syncs, scheduled jobs and enforcement, newest first,
 * grouped by day, in local time and UTC, with search, filters (kind, stack,
 * host) and "load more". The filters are kept in the address, so other pages
 * can link to a stack's log.
 */
import { computed, getCurrentInstance, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import DkButton from "../components/ui/DkButton.vue";
import type { ActivityEntry } from "../components/dashboard/ActivityList.vue";
import { actionWords, iconOf, kindOf, showsDetail, toneOf } from "../components/dashboard/activityText";
import type { ActivityKind } from "../components/dashboard/activityText";

const CATEGORIES: ActivityKind[] = [ "stack", "exited", "git", "jobs", "enforcement" ];
const KIND_CHIPS: (ActivityKind | "")[] = [ "", ...CATEGORIES ];
const KIND_ICONS: Record<ActivityKind, string> = {
    stack: "layer-group",
    exited: "circle-exclamation",
    git: "code-branch",
    jobs: "clock-rotate-left",
    enforcement: "shield-halved",
};
const PAGE = 50;

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

const text = (v: unknown) => typeof v === "string" ? v : "";
const host = ref(text(route.query.host) || "*");
const category = ref<ActivityKind | "">(CATEGORIES.includes(text(route.query.kind) as ActivityKind) ? text(route.query.kind) as ActivityKind : "");
const stack = ref(text(route.query.stack));
const search = ref(text(route.query.q));

const entries = ref<ActivityEntry[]>([]);
const stacksByHost = ref<Record<string, string[]>>({});
/** Per host: the oldest entry loaded, and whether there are older ones */
const cursors = ref<Record<string, { before?: number; hasMore: boolean }>>({});
const loading = ref(false);
let generation = 0;

// The local time zone, beside the time column; not when it is UTC anyway
const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
const zone = /^(Etc\/)?(UTC|GMT|Universal|Zulu)$/.test(localZone) ? "" : localZone;

// From this page's own root, so it follows hosts that connect after a
// reload; none until logged in, as nothing would answer before
const endpoints = computed<string[]>(() => root?.loggedIn ? Object.keys(root.agentList ?? {}).filter(e => root.agentStatusList[e] === "online") : []);
const shownEndpoints = computed(() => host.value === "*" ? endpoints.value : endpoints.value.filter(e => e === host.value));
const showHost = computed(() => endpoints.value.length > 1);
const filtered = computed(() => !!category.value || !!stack.value || !!search.value.trim() || host.value !== "*");
const hasMore = computed(() => shownEndpoints.value.some(e => cursors.value[e]?.hasMore));
const stacks = computed(() => {
    const names = new Set(shownEndpoints.value.flatMap(e => stacksByHost.value[e] ?? []));
    if (stack.value) {
        names.add(stack.value);
    }
    return [ ...names ].sort((a, b) => a.localeCompare(b));
});

/**
 * Display name of a host
 * @param endpoint Endpoint, "" for this host
 * @returns Name
 */
function hostName(endpoint: string): string {
    return endpoint ? root.endpointDisplayFunction(endpoint) : t("thisHost");
}

/**
 * Ask one host for a page of its log
 * @param endpoint Endpoint, "" for this host
 * @param query Cursor and filters
 * @returns The answer, not ok after 20 seconds without one
 */
function requestPage(endpoint: string, query: object): Promise<{ ok: boolean; [key: string]: unknown }> {
    return new Promise((resolve) => {
        const timeout = setTimeout(() => resolve({ ok: false }), 20_000);
        root.emitAgent(endpoint, "activityPage", query, (res: { ok: boolean }) => {
            clearTimeout(timeout);
            resolve(res ?? { ok: false });
        });
    });
}

/**
 * Load a page from each host shown
 * @param more Older entries after the ones loaded; otherwise start over
 */
async function load(more: boolean) {
    const run = ++generation;
    loading.value = true;
    const targets = shownEndpoints.value.filter(e => !more || cursors.value[e]?.hasMore);
    const results = await Promise.all(targets.map(async endpoint => ({
        endpoint,
        res: await requestPage(endpoint, {
            before: more ? cursors.value[endpoint]?.before : undefined,
            limit: PAGE,
            stack: stack.value || undefined,
            category: category.value || undefined,
            search: search.value.trim() || undefined,
        }),
    })));
    if (run !== generation) {
        return;
    }
    const next = more ? [ ...entries.value ] : [];
    const nextCursors = more ? { ...cursors.value } : {};
    for (const { endpoint, res } of results) {
        if (!res.ok) {
            nextCursors[endpoint] = { hasMore: false };
            continue;
        }
        const list = (res.entries as Omit<ActivityEntry, "endpoint">[]).map(entry => ({ ...entry,
            endpoint }));
        next.push(...list);
        nextCursors[endpoint] = {
            before: list.length > 0 ? list[list.length - 1].id : cursors.value[endpoint]?.before,
            hasMore: res.hasMore === true,
        };
        stacksByHost.value = { ...stacksByHost.value,
            [endpoint]: res.stacks as string[] };
    }
    entries.value = next.sort((a, b) => b.time.localeCompare(a.time));
    cursors.value = nextCursors;
    loading.value = false;
}

/** Start over with the current filters */
function reload() {
    load(false);
}

/** Older entries */
function loadMore() {
    load(true);
}

/** Filters into the address */
function syncQuery() {
    const query: Record<string, string> = {};
    if (host.value !== "*") {
        query.host = host.value;
    }
    if (category.value) {
        query.kind = category.value;
    }
    if (stack.value) {
        query.stack = stack.value;
    }
    if (search.value.trim()) {
        query.q = search.value.trim();
    }
    router.replace({ query });
}

watch([ host, category, stack ], () => {
    syncQuery();
    reload();
});

// Search: once typing pauses
let searchTimer: ReturnType<typeof setTimeout> | undefined;
watch(search, () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
        syncQuery();
        reload();
    }, 300);
});

// Hosts that come online later
watch(() => JSON.stringify(endpoints.value), (now, before) => {
    if (before !== undefined) {
        reload();
    }
});

onMounted(reload);

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The time in UTC: 2026-12-08 21:41:05
 * @param date Time
 * @returns Text
 */
function utcText(date: Date): string {
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

/**
 * An entry as a row of the table
 * @param entry Entry
 * @returns Row
 */
function rowOf(entry: ActivityEntry) {
    const date = new Date(entry.time);
    const words = actionWords(t, entry);
    return {
        key: `${entry.endpoint}#${entry.id}`,
        time: entry.time,
        localTime: date.toLocaleTimeString(locale.value, { hour: "2-digit",
            minute: "2-digit",
            second: "2-digit" }),
        localFull: date.toLocaleString(locale.value, { dateStyle: "full",
            timeStyle: "medium" }),
        utc: utcText(date),
        stack: entry.stack,
        to: `/compose/${entry.stack}` + (entry.endpoint ? `/${entry.endpoint}` : ""),
        // Without a stack (an image cleanup) the words start the line
        words: entry.stack ? words : words.replace(/^./, c => c.toUpperCase()),
        detail: showsDetail(entry) ? entry.detail : "",
        user: entry.username ?? "",
        endpoint: entry.endpoint,
        action: entry.action,
        kind: kindOf(entry.action),
        tone: toneOf(entry.action),
        icon: iconOf(entry.action),
    };
}

/** Entries grouped by local day, newest first */
const days = computed(() => {
    const today = new Date();
    const yesterday = new Date(today.getTime() - 864e5);
    const groups: { key: string; title: string; subtitle: string; rows: ReturnType<typeof rowOf>[] }[] = [];
    for (const entry of entries.value) {
        const date = new Date(entry.time);
        const key = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
        let group = groups[groups.length - 1];
        if (!group || group.key !== key) {
            const long = date.toLocaleDateString(locale.value, { weekday: "long",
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
});

/** The entries loaded, as a CSV file */
function exportCsv() {
    const cell = (v: string) => /[",\n;]/.test(v) ? `"${v.replace(/"/g, "\"\"")}"` : v;
    const lines = [ [ "time_utc", "host", "stack", "action", "service", "user", "detail" ].join(",") ];
    for (const entry of entries.value) {
        lines.push([ new Date(entry.time).toISOString(), entry.endpoint || "local", entry.stack, entry.action, entry.service ?? "", entry.username ?? "", entry.detail ?? "" ].map(v => cell(String(v))).join(","));
    }
    const url = URL.createObjectURL(new Blob([ lines.join("\n") + "\n" ], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `activity-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
</script>

<style scoped lang="scss">
.activity-page__head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--dk-space-3) var(--dk-space-4);
    margin-bottom: var(--dk-space-4);
}

.activity-page__title {
    margin: 0;
}

.activity-page__lead {
    margin: var(--dk-space-1) 0 0;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
}

.activity-page__actions {
    display: flex;
    gap: var(--dk-space-2);
}

.activity-page__panel {
    padding: 0;
}

// Toolbar: search and selects, then the kind chips
.activity-toolbar {
    display: grid;
    grid-template-columns: minmax(12rem, 1fr) auto;
    gap: var(--dk-space-3);
    padding: var(--dk-space-3) var(--dk-space-4);
    border-bottom: 1px solid var(--dk-color-border);
    border-radius: inherit;
    border-bottom-left-radius: 0;
    border-bottom-right-radius: 0;
    background: var(--dk-color-surface-header);
}

.activity-toolbar__search {
    position: relative;
    max-width: 28rem;

    input {
        padding-left: 2rem;
    }
}

.activity-toolbar__search-icon {
    position: absolute;
    top: 50%;
    left: 0.7rem;
    transform: translateY(-50%);
    color: var(--dk-color-placeholder);
    font-size: 0.8rem;
    pointer-events: none;
}

.activity-toolbar__selects {
    display: flex;
    gap: var(--dk-space-2);

    select {
        width: auto;
        min-width: 9rem;
        max-width: 16rem;
    }
}

.activity-kinds {
    grid-column: 1 / -1;
    display: flex;
    flex-wrap: wrap;
    gap: var(--dk-space-2);
}

.activity-kinds__chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 11px;
    border: 1px solid var(--dk-color-border-strong);
    border-radius: var(--dk-radius-pill);
    background: transparent;
    color: var(--dk-color-text);
    font-size: var(--dk-font-size-xs);
    font-weight: 500;
    line-height: 1.5;
    cursor: pointer;
    transition: background-color 0.15s, border-color 0.15s, color 0.15s;

    svg {
        font-size: 0.7rem;
        opacity: 0.8;
    }

    &:hover {
        border-color: var(--dk-color-text-muted);
        color: var(--dk-color-text-strong);
    }

    &[aria-pressed="true"] {
        border-color: var(--dk-color-accent);
        background: rgba(var(--dk-color-accent-rgb), 0.14);
        color: var(--dk-color-text-strong);
    }

    &:focus-visible {
        outline: 2px solid var(--dk-color-accent);
        outline-offset: 2px;
    }
}

// The table: time, event, user, (host), UTC
.activity-table {
    --activity-columns: 6.5rem minmax(0, 1fr) 10rem 10.5rem;

    font-size: var(--dk-font-size-sm);

    &--host {
        --activity-columns: 6.5rem minmax(0, 1fr) 10rem 9rem 10.5rem;
    }
}

.activity-table__head,
.activity-row {
    display: grid;
    grid-template-columns: var(--activity-columns);
    align-items: center;
    gap: var(--dk-space-3);
    padding: 0 var(--dk-space-4);
}

.activity-table__head {
    padding-top: var(--dk-space-2);
    padding-bottom: var(--dk-space-2);
    border-bottom: 1px solid var(--dk-color-border);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
}

.activity-table__zone {
    margin-left: 2px;
    font-weight: 400;
    letter-spacing: 0;
    text-transform: none;
    opacity: 0.8;
}

.activity-table__utc-head {
    text-align: right;
}

.activity-day__title {
    position: sticky;
    top: 0;
    z-index: 1;
    padding: var(--dk-space-2) var(--dk-space-4);
    border-bottom: 1px solid var(--dk-color-border);
    background: var(--dk-color-surface-translucent);
    backdrop-filter: blur(6px);
    font-size: var(--dk-font-size-xs);

    strong {
        color: var(--dk-color-text-strong);
        font-weight: 600;
    }
}

.activity-day__date {
    margin-left: var(--dk-space-2);
    color: var(--dk-color-text-muted);
}

.activity-day__count {
    margin-left: var(--dk-space-2);
    padding: 1px 7px;
    border-radius: var(--dk-radius-pill);
    background: var(--dk-color-surface-sunken);
    color: var(--dk-color-text-muted);
}

.activity-row {
    min-height: 44px;
    padding-top: 6px;
    padding-bottom: 6px;
    padding-left: calc(var(--dk-space-4) - 2px);
    border-bottom: 1px solid var(--dk-color-border);
    border-left: 2px solid transparent;
    transition: background-color 0.12s;

    &:hover {
        background: var(--dk-color-surface-sunken);
    }

    &--danger {
        border-left-color: var(--dk-color-danger);
    }

    &--warning {
        border-left-color: var(--dk-color-warning);
    }
}

.activity-day:last-child .activity-row:last-child {
    border-bottom: 0;
}

.activity-row__time,
.activity-row__utc {
    color: var(--dk-color-text-muted);
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-xs);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}

.activity-row__time {
    color: var(--dk-color-text);
}

.activity-row__utc {
    text-align: right;
}

.activity-row__event {
    display: flex;
    align-items: center;
    gap: var(--dk-space-3);
    min-width: 0;
}

.activity-row__icon {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    border-radius: var(--dk-radius-xs);
    background: color-mix(in srgb, var(--dk-color-text-muted) 16%, transparent);
    color: var(--dk-color-text);
    font-size: 0.72rem;

    &--success {
        background: color-mix(in srgb, var(--dk-color-status-active) 16%, transparent);
        color: var(--dk-color-status-active);
    }

    &--warning {
        background: color-mix(in srgb, var(--dk-color-status-warning) 18%, transparent);
        color: var(--dk-color-status-warning);
    }

    &--danger {
        background: color-mix(in srgb, var(--dk-color-danger) 16%, transparent);
        color: var(--dk-color-danger);
    }
}

.activity-row__text {
    min-width: 0;
    color: var(--dk-color-text);
    overflow-wrap: anywhere;
}

.activity-row__stack {
    color: var(--dk-color-text-strong);
    font-weight: 600;
    text-decoration: none;

    &:hover {
        text-decoration: underline;
    }
}

.activity-row__detail {
    display: inline-block;
    max-width: 100%;
    margin-left: 4px;
    padding: 0 6px;
    overflow: hidden;
    border-radius: var(--dk-radius-xs);
    background: var(--dk-color-surface-sunken);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
    text-overflow: ellipsis;
    vertical-align: middle;
    white-space: nowrap;
}

.activity-row__user,
.activity-row__host {
    min-width: 0;
    overflow: hidden;
    color: var(--dk-color-text);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.activity-row__user {
    display: flex;
    align-items: center;
    gap: var(--dk-space-2);

    &--system {
        color: var(--dk-color-text-muted);
    }
}

.activity-row__user-name {
    overflow: hidden;
    text-overflow: ellipsis;
}

.activity-row__avatar {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: rgba(var(--dk-color-accent-rgb), 0.18);
    color: var(--dk-color-text-strong);
    font-size: 0.65rem;
    font-weight: 600;

    .activity-row__user--system & {
        background: var(--dk-color-surface-sunken);
        color: var(--dk-color-text-muted);
        font-size: 0.55rem;
    }
}

.activity-page__empty {
    margin: 0;
    padding: 2.5rem var(--dk-space-4);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
    text-align: center;

    p {
        margin: var(--dk-space-2) 0 0;
    }
}

.activity-page__empty-icon {
    font-size: 1.6rem;
    opacity: 0.5;
}

.activity-page__end {
    margin: 0;
    padding: var(--dk-space-3) var(--dk-space-4);
    border-top: 1px solid var(--dk-color-border);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
    text-align: center;
}

.activity-page__more {
    display: flex;
    justify-content: center;
    padding: var(--dk-space-3) var(--dk-space-4);
    border-top: 1px solid var(--dk-color-border);
}

// Tablets: no host column
@media (max-width: 1199.98px) {
    .activity-table--host {
        --activity-columns: 6.5rem minmax(0, 1fr) 10rem 10.5rem;
    }

    .activity-row__host,
    .activity-table__host-head {
        display: none;
    }
}

// Phones: each entry as lines: the event, then time and user, then UTC
@media (max-width: 767.98px) {
    .activity-page__head {
        align-items: flex-start;
    }

    .activity-toolbar {
        grid-template-columns: 1fr;
        padding: var(--dk-space-3);
    }

    .activity-toolbar__search {
        max-width: none;
    }

    .activity-toolbar__selects select {
        flex: 1 1 8rem;
        min-width: 0;
        max-width: none;
    }

    .activity-kinds {
        flex-wrap: nowrap;
        margin: 0 calc(-1 * var(--dk-space-3));
        padding: 0 var(--dk-space-3) 2px;
        overflow-x: auto;
        scrollbar-width: none;

        &::-webkit-scrollbar {
            display: none;
        }
    }

    .activity-kinds__chip {
        flex: none;
    }

    .activity-table__head {
        display: none;
    }

    .activity-row {
        grid-template-columns: auto 1fr;
        grid-template-areas:
            "event event"
            "time user"
            "utc utc";
        gap: 2px var(--dk-space-2);
        padding: var(--dk-space-2) var(--dk-space-3);
        padding-left: calc(var(--dk-space-3) - 2px);
    }

    .activity-row__event {
        grid-area: event;
        align-items: flex-start;
    }

    .activity-row__time {
        grid-area: time;
        padding-left: calc(26px + var(--dk-space-3));
    }

    .activity-row__user {
        grid-area: user;
        justify-content: flex-end;
        font-size: var(--dk-font-size-xs);
    }

    .activity-row__avatar {
        width: 16px;
        height: 16px;
        font-size: 0.55rem;
    }

    .activity-row__utc {
        grid-area: utc;
        padding-left: calc(26px + var(--dk-space-3));
        font-size: 0.68rem;
        text-align: left;

        &::after {
            content: " UTC";
        }
    }

    .activity-day__title {
        padding: var(--dk-space-2) var(--dk-space-3);
    }
}
</style>
