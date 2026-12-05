<template>
    <section class="panel" :aria-labelledby="headingId">
        <header class="panel__head">
            <h2 :id="headingId" class="panel__title">{{ title }}</h2>
            <div v-if="$slots.actions" class="panel__actions">
                <slot name="actions" />
            </div>
        </header>
        <div :class="{ panel__body: padded }">
            <slot />
        </div>
    </section>
</template>

<script setup lang="ts">
/**
 * A section of the home dashboard: a title row with optional actions on the
 * right, then rows (padded = false) or free content.
 */
import { useId } from "vue";

withDefaults(defineProps<{
    title: string;
    /** Padding around the content; off for lists whose rows have their own */
    padded?: boolean;
}>(), {
    padded: false,
});

const headingId = useId();
</script>

<style scoped lang="scss">
.panel {
    min-width: 0;
    overflow: hidden;
    border: 1px solid var(--dk-color-border);
    border-radius: var(--dk-radius-md);
    background-color: var(--dk-color-surface);
}

.panel__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--dk-space-3);
    min-height: 49px;
    padding: var(--dk-space-3) var(--dk-space-4);
    border-bottom: 1px solid var(--dk-color-border);
}

.panel__title {
    margin: 0;
    color: var(--dk-color-text-strong);
    font-size: var(--dk-font-size-md);
    font-weight: 600;
}

.panel__actions {
    display: flex;
    align-items: center;
    gap: var(--dk-space-2);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.panel__body {
    padding: var(--dk-space-4);
}
</style>
