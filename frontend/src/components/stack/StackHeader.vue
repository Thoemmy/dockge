<template>
    <h1 v-if="ctx.isAdd" class="mb-3">{{ $t("compose") }}</h1>
    <h1 v-else class="mb-3">
        <Uptime :stack="ctx.globalStack" :pill="true" /> {{ ctx.stack.name }}
        <span v-if="$root.agentCount > 1 && ctx.endpoint !== ''" class="agent-name">
            ({{ ctx.endpointDisplay }})
        </span>
    </h1>
</template>

<script setup lang="ts">
/** Page title: the stack name with its status, or "Compose" for a new stack */
import Uptime from "../Uptime.vue";
import { useStackContext } from "./context";

const ctx = useStackContext();
</script>

<style scoped lang="scss">
.agent-name {
    font-size: var(--dk-font-size-sm);
    color: var(--dk-color-text-muted);
}
</style>
