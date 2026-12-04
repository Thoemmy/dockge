<template>
    <h4 class="mb-3">{{ $tc("container", 2) }}</h4>

    <div v-if="ctx.isEditMode" class="input-group mb-3">
        <input
            v-model="newContainerName"
            :placeholder="$t(`New Container Name...`)"
            class="form-control"
            @keyup.enter="addContainer"
        />
        <button class="btn btn-primary" @click="addContainer">
            {{ $t("addContainer") }}
        </button>
    </div>

    <div ref="containerList">
        <Container
            v-for="(service, name) in ctx.jsonConfig.services"
            :key="name"
            :name="name"
            :is-edit-mode="ctx.isEditMode"
            :first="name === Object.keys(ctx.jsonConfig.services)[0]"
            :serviceStatus="ctx.serviceStatusList[name]"
            :dockerStats="ctx.dockerStats"
            @start-service="ctx.startService"
            @stop-service="ctx.stopService"
            @restart-service="ctx.restartService"
        />
    </div>
</template>

<script setup lang="ts">
/** The stack's services, one Container card each, and the "add container" field */
import { getCurrentInstance, ref } from "vue";
import Container from "../Container.vue";
import { useStackContext } from "./context";

const ctx = useStackContext();
// Toasts live on the root component (main.ts)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;
const newContainerName = ref("");
const containerList = ref<HTMLElement | null>(null);

/**
 * Add a service named after the input field and scroll to it
 * @returns {void}
 */
function addContainer() {
    const name = newContainerName.value;

    if (ctx.jsonConfig.services[name]) {
        root.toastError("Container name already exists");
        return;
    }

    if (!name) {
        root.toastError("Container name cannot be empty");
        return;
    }

    ctx.jsonConfig.services[name] = {
        restart: "unless-stopped",
    };
    newContainerName.value = "";
    containerList.value?.lastElementChild?.scrollIntoView({
        block: "start",
        behavior: "smooth"
    });
}
</script>
