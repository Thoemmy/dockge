<template>
    <component :is="href ? 'a' : 'span'" :href="href" :target="href ? target : undefined" :rel="href && target === '_blank' ? 'noopener' : undefined" class="badge" :class="classes">
        <slot />
    </component>
</template>

<script setup lang="ts">
/**
 * Small status / label pill.
 *
 *   <DkBadge tone="danger">exited</DkBadge>
 *   <DkBadge tone="secondary" :href="url" target="_blank">8080</DkBadge>
 *
 * `tone` accepts the colour names returned by statusColor() in util-common
 * (primary, danger, warning, secondary, dark, ...), so stack status can be
 * passed through directly.
 */
import { computed } from "vue";

const props = withDefaults(defineProps<{
    tone?: string;
    pill?: boolean;
    href?: string;
    target?: string;
}>(), {
    tone: "secondary",
    href: undefined,
    target: undefined,
});

const classes = computed(() => [
    props.tone ? `bg-${props.tone}` : "",
    { "rounded-pill": props.pill },
]);
</script>
