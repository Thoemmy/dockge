<template>
    <div class="editor-diff">
        <p v-if="ctx.changeCount === 0" class="dk-panel dk-panel__empty">{{ $t("noUnsavedChanges") }}</p>
        <DiffFiles :files="files" />
    </div>
</template>

<script setup lang="ts">
/** Unsaved changes of both files, as line diffs against the files when editing started */
import { computed } from "vue";
import { useStackContext } from "./context";
import DiffFiles from "./DiffFiles.vue";

const ctx = useStackContext();

const files = computed(() => [
    {
        name: ctx.stack.composeFileName || "compose.yaml",
        before: ctx.original.yaml,
        after: ctx.stack.composeYAML ?? "",
    },
    {
        name: ".env",
        before: ctx.original.env,
        after: ctx.stack.composeENV ?? "",
    },
]);
</script>
