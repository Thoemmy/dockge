<template>
    <div class="btn-group" role="group" :aria-label="label">
        <slot />
    </div>
</template>

<script setup lang="ts">
/**
 * Joins adjacent DkButtons (and a DkMenu trigger) into one segmented control.
 */
defineProps<{
    /** Accessible name for the group */
    label?: string;
}>();
</script>
