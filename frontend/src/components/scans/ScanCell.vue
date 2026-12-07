<template>
    <span class="scan-cell" :data-scan-state="state">
        <span v-if="state === 'scanning'" class="scan-cell__note">
            <font-awesome-icon icon="spinner" spin aria-hidden="true" /> {{ $t("scanScanning") }}
        </span>
        <span v-else-if="state === 'queued'" class="scan-cell__note">{{ $t("scanQueued") }}</span>
        <span v-else-if="state === 'error'" class="scan-cell__note scan-cell__note--error" :title="error">
            <font-awesome-icon icon="triangle-exclamation" aria-hidden="true" /> {{ $t("scanFailed") }}
            <span class="visually-hidden">: {{ error }}</span>
        </span>
        <button v-else-if="state === 'scanned'" type="button" class="scan-cell__open" :aria-label="$t('scanShowFindings', [ name ])" @click="emit('open')">
            <VulnBadges :counts="summary?.counts" :compact="compact" />
        </button>
        <span v-else class="scan-cell__note">{{ $t("scanNotScannedShort") }}</span>
    </span>
</template>

<script setup lang="ts">
/** An image's scan state for the Images page: badges that open the findings, or queued / scanning / failed / not scanned */
import VulnBadges from "./VulnBadges.vue";
import type { ScanState, ScanSummary } from "./scans";

defineProps<{
    state: ScanState;
    summary?: ScanSummary;
    error?: string;
    /** Image name, for the button's label */
    name: string;
    compact?: boolean;
}>();

const emit = defineEmits<{
    (e: "open"): void;
}>();
</script>

<style scoped lang="scss">
.scan-cell__note {
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
    white-space: nowrap;

    &--error {
        color: var(--dk-color-status-exited);
    }
}

.scan-cell__open {
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;

    &:hover :deep(.vuln-badge) {
        filter: brightness(1.15);
    }
}
</style>
