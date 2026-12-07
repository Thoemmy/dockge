<template>
    <section class="settings-card" :class="{ 'settings-card--danger': danger }" :aria-labelledby="titleId">
        <header class="settings-card__head">
            <div class="settings-card__heading">
                <h2 :id="titleId" class="settings-card__title">{{ title }}</h2>
                <p v-if="description" class="settings-card__desc">{{ description }}</p>
            </div>
            <div v-if="$slots.actions" class="settings-card__actions">
                <slot name="actions" />
            </div>
        </header>
        <div class="settings-card__body" :class="{ 'settings-card__body--flush': flush }">
            <slot />
        </div>
    </section>
</template>

<script setup lang="ts">
/** A group of settings on a settings page: a title, an optional line about it, rows */
import { useId } from "vue";

defineProps<{
    title: string;
    description?: string;
    /** Red border: settings that are hard to undo */
    danger?: boolean;
    /** No padding: for lists that bring their own */
    flush?: boolean;
}>();
const titleId = `settings-card-${useId()}`;
</script>

<style scoped lang="scss">
.settings-card {
    border: 1px solid var(--dk-color-border);
    border-radius: var(--dk-radius-md);
    background: var(--dk-color-surface);

    & + & {
        margin-top: var(--dk-space-4);
    }
}

.settings-card--danger {
    border-color: color-mix(in srgb, var(--dk-color-danger) 55%, var(--dk-color-border));
}

.settings-card__head {
    display: flex;
    align-items: flex-start;
    gap: var(--dk-space-3);
    padding: var(--dk-space-3) var(--dk-space-4);
    border-bottom: 1px solid var(--dk-color-border);
}

.settings-card__heading {
    flex: 1;
    min-width: 0;
}

.settings-card__title {
    margin: 0;
    color: var(--dk-color-text-strong);
    font-size: var(--dk-font-size-base);
    font-weight: 600;
}

.settings-card__desc {
    margin: 2px 0 0;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
}

.settings-card__actions {
    display: flex;
    flex: none;
    gap: var(--dk-space-2);
}

.settings-card__body {
    padding: 0 var(--dk-space-4);
}

.settings-card__body--flush {
    padding: 0;
}
</style>
