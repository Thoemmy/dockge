<template>
    <div class="kpi">
        <span class="kpi__label">{{ label }}</span>
        <span class="kpi__value">
            <span class="kpi__number">{{ value }}</span>
            <span v-if="unit" class="kpi__unit">{{ unit }}</span>
        </span>
        <span class="kpi__bar" aria-hidden="true">
            <span class="kpi__fill" :class="`kpi__fill--${tone}`" :style="{ width: `${Math.max(0, Math.min(100, percent ?? 0))}%` }" />
        </span>
        <span class="kpi__sub">{{ sub }}</span>
    </div>
</template>

<script setup lang="ts">
/**
 * One figure on the home dashboard, with a bar for its share of the whole
 *
 *   <KpiCard label="Stacks running" value="9" unit="/ 14" :percent="64" tone="active" sub="2 exited · 3 inactive" />
 */
withDefaults(defineProps<{
    label: string;
    value: string | number;
    unit?: string;
    /** Bar fill, 0–100; empty without */
    percent?: number;
    tone?: "active" | "accent" | "warning";
    sub?: string;
}>(), {
    unit: undefined,
    percent: undefined,
    tone: "accent",
    sub: "",
});
</script>

<style scoped lang="scss">
.kpi {
    display: flex;
    flex-direction: column;
    gap: var(--dk-space-2);
    min-width: 0;
    padding: var(--dk-space-4) var(--dk-space-4);
    border: 1px solid var(--dk-color-border);
    border-radius: var(--dk-radius-md);
    background-color: var(--dk-color-surface);
}

.kpi__label,
.kpi__sub {
    overflow: hidden;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.kpi__label {
    font-weight: 500;
}

.kpi__value {
    display: flex;
    align-items: baseline;
    gap: 6px;
}

.kpi__number {
    color: var(--dk-color-text-strong);
    font-size: 28px;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
    line-height: 1.1;
}

.kpi__unit {
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
}

.kpi__bar {
    display: block;
    height: 6px;
    overflow: hidden;
    border-radius: 3px;
    background-color: var(--dk-color-border);
}

.kpi__fill {
    display: block;
    height: 100%;
    border-radius: 3px;
    transition: width var(--dk-duration-fast, 0.2s);

    &--active {
        background-color: var(--dk-color-status-active);
    }

    &--accent {
        background-color: var(--dk-color-accent);
    }

    &--warning {
        background-color: var(--dk-color-status-warning);
    }
}

@media (max-width: 575px) {
    .kpi {
        padding: var(--dk-space-3);
    }

    .kpi__number {
        font-size: 22px;
    }
}
</style>
