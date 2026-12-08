<template>
    <div class="activity-page">
        <header class="activity-page__head">
            <h1 class="dk-page-title activity-page__title">{{ $t("activityLog") }}</h1>
            <span class="activity-page__spacer" />
            <div class="activity-page__filters">
                <label class="visually-hidden" for="activity-host">{{ $t("activityFilterHost") }}</label>
                <select v-if="endpoints.length > 1" id="activity-host" v-model="host" class="form-select form-select-sm">
                    <option value="*">{{ $t("activityAllHosts") }}</option>
                    <option v-for="endpoint in endpoints" :key="endpoint" :value="endpoint">{{ hostName(endpoint) }}</option>
                </select>
                <label class="visually-hidden" for="activity-category">{{ $t("activityFilterKind") }}</label>
                <select id="activity-category" v-model="category" class="form-select form-select-sm">
                    <option value="">{{ $t("activityAllKinds") }}</option>
                    <option v-for="kind in CATEGORIES" :key="kind" :value="kind">{{ $t(`activityKind_${kind}`) }}</option>
                </select>
                <label class="visually-hidden" for="activity-stack">{{ $t("activityFilterStack") }}</label>
                <select id="activity-stack" v-model="stack" class="form-select form-select-sm">
                    <option value="">{{ $t("activityAllStacks") }}</option>
                    <option v-for="name in stacks" :key="name" :value="name">{{ name }}</option>
                </select>
                <DkButton size="sm" variant="outline-neutral" icon="rotate" :title="$t('activityRefresh')" :aria-label="$t('activityRefresh')" :loading="loading" @click="reload" />
            </div>
        </header>

        <section class="dk-panel activity-page__panel">
            <p v-if="loading && entries.length === 0" class="activity-page__empty">{{ $t("loading") }}</p>
            <p v-else-if="entries.length === 0" class="activity-page__empty">{{ filtered ? $t("activityNoMatch") : $t("noActivity") }}</p>
            <template v-else>
                <div v-for="day in days" :key="day.key" class="activity-day" :data-day="day.key">
                    <h2 class="activity-day__title">{{ day.title }}</h2>
                    <ActivityList :entries="day.entries" :host-name="hostName" time-only />
                </div>
            </template>
            <div v-if="hasMore" class="activity-page__more">
                <DkButton id="activity-more" size="sm" variant="outline-neutral" :loading="loading" @click="loadMore">{{ $t("activityLoadMore") }}</DkButton>
            </div>
            <p v-else-if="entries.length > 0" class="activity-page__end">{{ $t("activityEnd") }}</p>
        </section>
    </div>
</template>

<script setup lang="ts">
/**
 * The activity log of all hosts: what users did, stacks that stopped by
 * themselves, Git syncs, scheduled jobs and enforcement, newest first,
 * grouped by day, with filters (host, kind, stack) and "load more". The
 * filters are kept in the address, so other pages can link to a stack's log.
 */
import { computed, getCurrentInstance, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import DkButton from "../components/ui/DkButton.vue";
import ActivityList from "../components/dashboard/ActivityList.vue";
import type { ActivityEntry } from "../components/dashboard/ActivityList.vue";

const CATEGORIES = [ "stack", "exited", "git", "jobs", "enforcement" ] as const;
const PAGE = 50;

const { t, locale } = useI18n();
const route = useRoute();
const router = useRouter();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

const text = (v: unknown) => typeof v === "string" ? v : "";
const host = ref(text(route.query.host) || "*");
const category = ref(CATEGORIES.includes(text(route.query.kind) as typeof CATEGORIES[number]) ? text(route.query.kind) : "");
const stack = ref(text(route.query.stack));

const entries = ref<ActivityEntry[]>([]);
const stacksByHost = ref<Record<string, string[]>>({});
/** Per host: the oldest entry loaded, and whether there are older ones */
const cursors = ref<Record<string, { before?: number; hasMore: boolean }>>({});
const loading = ref(false);
let generation = 0;

// From this page's own root, so it follows hosts that connect after a
// reload; none until logged in, as nothing would answer before
const endpoints = computed<string[]>(() => root?.loggedIn ? Object.keys(root.agentList ?? {}).filter(e => root.agentStatusList[e] === "online") : []);
const shownEndpoints = computed(() => host.value === "*" ? endpoints.value : endpoints.value.filter(e => e === host.value));
const filtered = computed(() => !!category.value || !!stack.value || host.value !== "*");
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

// Filters: into the address, then load again
watch([ host, category, stack ], () => {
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
    router.replace({ query });
    reload();
});

// Hosts that come online later
watch(() => JSON.stringify(endpoints.value), (now, before) => {
    if (before !== undefined) {
        reload();
    }
});

onMounted(reload);

/** Entries grouped by local day, newest first */
const days = computed(() => {
    const today = new Date();
    const yesterday = new Date(today.getTime() - 864e5);
    const groups: { key: string; title: string; entries: ActivityEntry[] }[] = [];
    for (const entry of entries.value) {
        const date = new Date(entry.time);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
        let group = groups[groups.length - 1];
        if (!group || group.key !== key) {
            const title = date.toDateString() === today.toDateString() ? t("today")
                : date.toDateString() === yesterday.toDateString() ? t("yesterday")
                    : date.toLocaleDateString(locale.value, { weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: date.getFullYear() === today.getFullYear() ? undefined : "numeric" });
            group = { key,
                title,
                entries: [] };
            groups.push(group);
        }
        group.entries.push(entry);
    }
    return groups;
});
</script>

<style scoped lang="scss">
.activity-page__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-3) var(--dk-space-4);
    margin-bottom: var(--dk-space-4);
}

.activity-page__title {
    margin: 0;
}

.activity-page__spacer {
    flex: 1;
}

.activity-page__filters {
    display: flex;
    flex-wrap: wrap;
    gap: var(--dk-space-2);

    select {
        width: auto;
        min-width: 9rem;
        max-width: 16rem;
    }
}

.activity-page__panel {
    padding: 0;
}

.activity-page__empty,
.activity-page__end {
    margin: 0;
    padding: var(--dk-space-5) var(--dk-space-4);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
}

.activity-page__end {
    padding-top: var(--dk-space-2);
    text-align: center;
    font-size: var(--dk-font-size-xs);
}

.activity-page__more {
    display: flex;
    justify-content: center;
    padding: var(--dk-space-2) var(--dk-space-4) var(--dk-space-4);
}

.activity-day + .activity-day {
    border-top: 1px solid var(--dk-color-border);
}

.activity-day__title {
    margin: 0;
    padding: var(--dk-space-3) var(--dk-space-4) 0;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
}

@media (max-width: 767.98px) {
    .activity-page__filters {
        width: 100%;

        select {
            flex: 1 1 8rem;
            min-width: 0;
            max-width: none;
        }
    }
}
</style>
