<template>
    <div>
        <h4 class="mb-3">{{ $t("extra") }}</h4>
        <div class="shadow-box big-padding mb-3">
            <!-- URLs -->
            <div class="mb-4">
                <label class="form-label">
                    {{ $tc("url", 2) }}
                </label>
                <ArrayInput name="urls" :display-name="$t('url')" placeholder="https://" object-type="x-dockge" />
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
/** Editor for `x-dockge.urls`, the links shown under the toolbar */
import ArrayInput from "../ArrayInput.vue";
</script>
