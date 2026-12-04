<template>
    <section class="dk-panel mb-4" aria-labelledby="stack-shell-title">
        <header class="dk-panel__head shell__head">
            <h2 id="stack-shell-title" class="dk-panel__title">{{ $t("terminal") }}</h2>

            <label class="visually-hidden" for="stack-shell-service">{{ $t("service") }}</label>
            <select id="stack-shell-service" v-model="service" class="form-select form-select-sm shell__select">
                <option value="" disabled>{{ $t("chooseService") }}</option>
                <option v-for="name in runningServices" :key="name" :value="name">{{ name }}</option>
            </select>

            <div class="shell__shells" role="group" :aria-label="$t('shell')">
                <button
                    v-for="option in shells"
                    :key="option"
                    type="button"
                    class="shell__shell"
                    :class="{ active: shell === option }"
                    :aria-pressed="shell === option"
                    @click="shell = option"
                >
                    {{ option }}
                </button>
            </div>
        </header>

        <div class="dk-panel__body">
            <Terminal
                v-if="service && runningServices.includes(service)"
                :key="`${service}:${shell}`"
                class="shell__terminal"
                mode="interactive"
                :rows="20"
                :name="terminalName"
                :endpoint="ctx.endpoint"
                :stack-name="ctx.stack.name"
                :service-name="service"
                :shell="shell"
            />
            <p v-else-if="runningServices.length === 0" class="shell__hint">{{ $t("noRunningServices") }}</p>
            <p v-else class="shell__hint">{{ $t("chooseServiceHint") }}</p>
        </div>
    </section>
</template>

<script setup lang="ts">
/**
 * A shell inside one of the stack's running containers. Replaces the
 * separate container terminal page, which still works for old links.
 */
import { computed, ref, watch } from "vue";
import Terminal from "../Terminal.vue";
import { getContainerExecTerminalName } from "../../../../common/util-common";
import { useStackContext } from "./context";
import { isUp, serviceState } from "./services";

const ctx = useStackContext();
const shells = [ "bash", "sh" ];
const shell = ref("bash");

/** Services with a container that can take a shell */
const runningServices = computed(() => Object.keys(ctx.jsonConfig.services ?? {}).filter((name) => {
    const state = serviceState(ctx.serviceStatusList, name);
    return isUp(state) || state === "unhealthy" || state === "starting";
}));

const service = ref(ctx.shellService);

// A shell button in the services table sets ?service=
watch(() => ctx.shellService, (value) => {
    if (value) {
        service.value = value;
    }
});

// Pick the only running service without asking
watch(runningServices, (list) => {
    if (!service.value && list.length === 1) {
        service.value = list[0];
    }
}, { immediate: true });

const terminalName = computed(() => getContainerExecTerminalName(ctx.endpoint, ctx.stack.name, service.value, 0));
</script>

<style scoped lang="scss">
.shell__head {
    flex-wrap: wrap;
}

.shell__select {
    width: auto;
    min-width: 160px;
    margin-left: auto;
}

.shell__shells {
    display: inline-flex;
    padding: 2px;
    border: 1px solid var(--dk-color-border);
    border-radius: var(--dk-radius-sm);
}

.shell__shell {
    padding: 2px var(--dk-space-3);
    border: 0;
    border-radius: var(--dk-radius-xs);
    background: transparent;
    color: var(--dk-color-text-muted);
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-sm);

    &.active {
        background-color: var(--dk-color-selected);
        color: var(--dk-color-text-strong);
    }
}

.shell__terminal {
    height: 420px;
}

.shell__hint {
    margin: 0;
    color: var(--dk-color-text-muted);
}
</style>
