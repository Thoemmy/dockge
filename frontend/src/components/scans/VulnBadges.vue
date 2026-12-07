<template>
    <span class="vuln-badges" :class="{ 'vuln-badges--compact': compact }">
        <template v-if="counts && total > 0">
            <span
                v-for="s in shownSeverities"
                :key="s"
                class="vuln-badge"
                :class="`vuln-badge--${s}`"
                :title="$t(`severity_${s}`)"
            >
                <span aria-hidden="true">{{ $t(`severityShort_${s}`) }}</span>
                <span class="visually-hidden">{{ $t(`severity_${s}`) }}:</span>
                {{ counts[s] }}
            </span>
        </template>
        <span v-else-if="counts" class="vuln-badge vuln-badge--clean">
            <font-awesome-icon icon="check" aria-hidden="true" /> {{ $t("scanClean") }}
        </span>
    </span>
</template>

<script setup lang="ts">
/**
 * Findings per severity as small badges ("C 2 H 5 M 12"); only severities
 * with findings, low and unknown left out when compact. "No findings" for a
 * clean scan.
 */
import { computed } from "vue";
import { SEVERITIES, totalFindings } from "./scans";
import type { ScanCounts } from "./scans";

const props = defineProps<{
    counts?: ScanCounts;
    /** Only critical, high and medium */
    compact?: boolean;
}>();

const total = computed(() => props.counts ? totalFindings(props.counts) : 0);
const shownSeverities = computed(() => SEVERITIES
    .filter(s => (props.counts?.[s] ?? 0) > 0)
    .filter(s => !props.compact || s === "critical" || s === "high" || s === "medium"));
</script>

<style scoped lang="scss">
.vuln-badges {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 4px;
}

.vuln-badge {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 0 6px;
    border-radius: var(--dk-radius-xs);
    font-size: var(--dk-font-size-xs);
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    line-height: 1.6;
    white-space: nowrap;

    &--critical {
        background: color-mix(in srgb, var(--dk-color-status-exited) 22%, transparent);
        color: var(--dk-color-status-exited);
    }

    &--high {
        background: color-mix(in srgb, #f97316 20%, transparent);
        color: #e8590c;
    }

    &--medium {
        background: color-mix(in srgb, var(--dk-color-warning) 18%, transparent);
        color: var(--dk-color-status-warning);
    }

    &--low,
    &--unknown {
        background: color-mix(in srgb, var(--dk-color-text-muted) 15%, transparent);
        color: var(--dk-color-text-muted);
    }

    &--clean {
        color: var(--dk-color-status-active);
        font-weight: 500;
    }
}
</style>
