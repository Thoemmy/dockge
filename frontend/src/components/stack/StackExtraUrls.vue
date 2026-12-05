<template>
    <div>
        <p class="text-muted small">{{ $t("linksHint") }}</p>
        <ArrayInput name="urls" :display-name="$t('url')" placeholder="https://" object-type="x-dockge" />
    </div>
</template>

<script setup lang="ts">
/** Editor for `x-dockge.urls`, the links shown under the toolbar */
import ArrayInput from "../ArrayInput.vue";
</script>
