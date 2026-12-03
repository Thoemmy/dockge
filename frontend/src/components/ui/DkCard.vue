<template>
    <component :is="tag" class="shadow-box" :class="{ 'big-padding': padding === 'lg' }">
        <div v-if="title || $slots.title || $slots.actions" class="dk-card__header">
            <component :is="titleTag" v-if="title || $slots.title" class="dk-card__title">
                <slot name="title">{{ title }}</slot>
            </component>
            <div v-if="$slots.actions" class="dk-card__actions">
                <slot name="actions" />
            </div>
        </div>
        <slot />
    </component>
</template>

<script setup lang="ts">
/**
 * Surface for grouping content (the `.shadow-box` look).
 *
 *   <DkCard title="Agents" padding="lg">
 *       <template #actions><DkButton size="sm">Add</DkButton></template>
 *       ...
 *   </DkCard>
 */
withDefaults(defineProps<{
    title?: string;
    /** Heading element for the title, to keep the page outline correct */
    titleTag?: string;
    padding?: "md" | "lg";
    tag?: string;
}>(), {
    title: undefined,
    titleTag: "h4",
    padding: "lg",
    tag: "div",
});
</script>

<style lang="scss">
.dk-card__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--dk-space-3);
    margin-bottom: var(--dk-space-4);
}

.dk-card__title {
    margin: 0;
}

.dk-card__actions {
    display: flex;
    align-items: center;
    gap: var(--dk-space-2);
}
</style>
