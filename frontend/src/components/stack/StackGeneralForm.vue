<template>
    <div>
        <div>
            <!-- Stack Name -->
            <div>
                <label for="name" class="form-label">{{ $t("stackName") }}</label>
                <input id="name" v-model="ctx.stack.name" type="text" class="form-control" required @blur="ctx.stackNameToLowercase">
                <div class="form-text">{{ $t("Lowercase only") }}</div>
            </div>

            <!-- Endpoint -->
            <div class="mt-3">
                <label for="stack-agent" class="form-label">{{ $t("kontamaAgent") }}</label>
                <select id="stack-agent" v-model="ctx.stack.endpoint" class="form-select">
                    <option v-for="(agent, agentEndpoint) in $root.agentList" :key="agentEndpoint" :value="agentEndpoint" :disabled="$root.agentStatusList[agentEndpoint] != 'online'">
                        ({{ $t($root.agentStatusList[agentEndpoint] ?? 'connecting') }}) {{ (agent.name !== '') ? agent.name : agent.url || $t("Current") }}
                    </option>
                </select>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
/** Name and agent of a new stack */
import { useStackContext } from "./context";

const ctx = useStackContext();
</script>
