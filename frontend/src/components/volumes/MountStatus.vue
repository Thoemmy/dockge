<template>
    <span class="mount-status" :class="`mount-status--${status}`">
        <span class="mount-status__dot" aria-hidden="true" />
        {{ $t(`mountStatus_${status}`) }}
    </span>
</template>

<script setup lang="ts">
/** Whether a running container, only stopped ones, or none mount a volume or folder */
import type { MountStatus } from "./volumes";

defineProps<{
    status: MountStatus;
}>();
</script>

<style scoped lang="scss">
.mount-status {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 1px 8px;
    border-radius: var(--dk-radius-pill);
    background: var(--dk-color-hover);
    color: var(--dk-color-text);
    font-size: var(--dk-font-size-xs);
    font-weight: 500;
    white-space: nowrap;
}

.mount-status__dot {
    width: 7px;
    height: 7px;
    border: 1.5px solid var(--dk-color-status-inactive);
    border-radius: 50%;
}

.mount-status--mounted .mount-status__dot {
    border-color: var(--dk-color-status-active);
    background: var(--dk-color-status-active);
}

.mount-status--unused {
    background: color-mix(in srgb, var(--dk-color-warning, #d97706) 16%, transparent);

    .mount-status__dot {
        border-style: dashed;
        border-color: var(--dk-color-warning, #d97706);
    }
}
</style>
