<template>
    <span class="threat-tags">
        <span v-if="vuln.kev" class="threat-tag threat-tag--kev" :class="{ 'threat-tag--overdue': overdue }" :title="kevTitle">
            <font-awesome-icon icon="bolt" aria-hidden="true" />
            {{ $t("threatKev") }}<template v-if="overdue"> · {{ $t("threatOverdue") }}</template>
        </span>
        <span v-if="vuln.ransomware" class="threat-tag threat-tag--kev" :title="$t('threatRansomwareHint')">{{ $t("threatRansomware") }}</span>
        <span v-if="vuln.epss !== undefined && vuln.epss >= minEpss" class="threat-tag" :class="{ 'threat-tag--likely': vuln.epss >= LIKELY_EPSS }" :title="$t('threatEpssHint', [ epssText(vuln.epss) ])">
            {{ $t("threatEpss") }} {{ epssText(vuln.epss) }}
        </span>
        <span v-if="vuln.running" class="threat-tag threat-tag--running" :title="$t('threatRunningHint')">
            <span class="threat-tag__dot" aria-hidden="true" />{{ $t("threatRunning") }}
        </span>
        <span v-if="showFixable && vuln.fixable" class="threat-tag threat-tag--fix">{{ $t("threatFixable") }}</span>
    </span>
</template>

<script setup lang="ts">
/**
 * Why a vulnerability matters: on the KEV list (and past its due date),
 * used by ransomware, its EPSS probability, used by a running container,
 * fixable.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { LIKELY_EPSS, epssText, kevOverdue } from "./scans";
import type { VulnEntry } from "./scans";

const props = withDefaults(defineProps<{
    vuln: VulnEntry;
    /** Leave out EPSS below this */
    minEpss?: number;
    showFixable?: boolean;
}>(), {
    minEpss: 0.01,
    showFixable: false,
});

const { t } = useI18n();
const overdue = computed(() => kevOverdue(props.vuln.kevDue));
const kevTitle = computed(() => props.vuln.kevDue ? t("threatKevDueHint", [ props.vuln.kevDue ]) : t("threatKevHint"));
</script>

<style scoped lang="scss">
.threat-tags {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 4px;
}

.threat-tag {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 0 7px;
    border: 1px solid var(--dk-color-border);
    border-radius: var(--dk-radius-pill);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
    font-variant-numeric: tabular-nums;
    line-height: 1.6;
    white-space: nowrap;

    &--kev {
        border-color: color-mix(in srgb, var(--dk-color-status-exited) 45%, transparent);
        background: color-mix(in srgb, var(--dk-color-status-exited) 14%, transparent);
        color: var(--dk-color-status-exited);
        font-weight: 600;
    }

    &--overdue {
        background: var(--dk-color-status-exited);
        color: #fff;
    }

    &--likely {
        border-color: color-mix(in srgb, #f97316 45%, transparent);
        color: #e8590c;
        font-weight: 600;
    }

    &--running {
        color: var(--dk-color-text);
    }

    &--fix {
        border-color: color-mix(in srgb, var(--dk-color-status-active) 40%, transparent);
        color: var(--dk-color-status-active);
    }
}

.threat-tag__dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--dk-color-status-active);
}
</style>
