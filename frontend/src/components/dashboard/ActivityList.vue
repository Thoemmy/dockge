<template>
    <ul v-if="rows.length > 0" class="activity">
        <li v-for="row in rows" :key="row.key" class="activity__row">
            <time class="activity__time" :datetime="row.time" :title="row.fullTime">{{ row.shortTime }}</time>
            <span class="activity__text"><router-link v-if="row.stack" :to="row.to" class="activity__stack">{{ row.stack }}</router-link> {{ row.what }}</span>
        </li>
    </ul>
    <p v-else class="activity__empty">{{ $t("noActivity") }}</p>
</template>

<script setup lang="ts">
/**
 * What happened to the stacks lately, newest first: what users did, and
 * stacks that stopped by themselves (backend/activity.ts), from all hosts.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";

export interface ActivityEntry {
    id: number;
    time: string;
    stack: string;
    action: string;
    service?: string;
    username?: string;
    detail?: string;
    /** Added here: the host it came from */
    endpoint: string;
}

const props = defineProps<{
    entries: ActivityEntry[];
    /** Display name of an endpoint, for entries from agents */
    hostName: (endpoint: string) => string;
    /** Always show the time of day (the activity page groups entries by day) */
    timeOnly?: boolean;
}>();

const { t, locale } = useI18n();

/** Actions with their own words; others show as they are */
const ACTIONS = [ "deploy", "save", "delete", "start", "stop", "restart", "update", "down", "exited", "start_service", "stop_service", "restart_service", "git_sync", "git_import", "git_auto_deployed", "git_auto_synced", "git_auto_waiting", "git_auto_failed", "git_auto_on", "git_auto_off", "enforce_blocked", "enforce_override" ];

/**
 * An entry in words, without the stack name: "restarted by admin", "exited (137)"
 * @param entry Entry
 * @returns Words
 */
function describe(entry: ActivityEntry): string {
    const known = ACTIONS.includes(entry.action) || /^job_(backup|image_cleanup|stack_update)_(ok|skipped|failed|blocked)$/.test(entry.action);
    let text = known ? t(`activity_${entry.action}`, [ entry.service ?? "" ]) : entry.action;
    if ((entry.action === "exited" || entry.action.startsWith("git_sync") || entry.action.startsWith("git_auto_") || entry.action.startsWith("job_") || entry.action.startsWith("enforce_")) && entry.detail) {
        text += ` (${entry.detail})`;
    }
    if (entry.username) {
        text += " " + t("activityBy", [ entry.username ]);
    }
    if (entry.endpoint) {
        text += " " + t("activityOn", [ props.hostName(entry.endpoint) ]);
    }
    return text;
}

const rows = computed(() => {
    const today = new Date().toDateString();
    return props.entries.map(entry => {
        const date = new Date(entry.time);
        const isToday = date.toDateString() === today;
        return {
            key: `${entry.endpoint}#${entry.id}`,
            time: entry.time,
            fullTime: date.toLocaleString(locale.value),
            shortTime: isToday || props.timeOnly
                ? date.toLocaleTimeString(locale.value, {
                    hour: "2-digit",
                    minute: "2-digit",
                })
                : date.toLocaleDateString(locale.value, {
                    weekday: "short",
                }),
            stack: entry.stack,
            to: `/compose/${entry.stack}` + (entry.endpoint ? `/${entry.endpoint}` : ""),
            // Without a stack (an image cleanup, a volume's backup) the text starts the line
            what: entry.stack ? describe(entry) : describe(entry).replace(/^./, c => c.toUpperCase()),
        };
    });
});

</script>

<style scoped lang="scss">
.activity {
    margin: 0;
    padding: var(--dk-space-2) var(--dk-space-4) var(--dk-space-3);
    list-style: none;
}

.activity__row {
    display: flex;
    gap: var(--dk-space-3);
    padding: 7px 0;
    font-size: var(--dk-font-size-sm);
}

.activity__time {
    flex: 0 0 auto;
    min-width: 52px;
    white-space: nowrap;
    color: var(--dk-color-text-muted);
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-xs);
    line-height: 20px;
}

.activity__text {
    flex: 1;
    min-width: 0;
    color: var(--dk-color-text);
}

.activity__stack {
    color: var(--dk-color-text-strong);
    font-weight: 600;
    text-decoration: none;

    &:hover {
        text-decoration: underline;
    }
}

.activity__empty {
    margin: 0;
    padding: var(--dk-space-5) var(--dk-space-4);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
}
</style>
