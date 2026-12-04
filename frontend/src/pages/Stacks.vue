<template>
    <div>
        <div class="d-flex align-items-center mb-3">
            <h1 class="mb-0 me-auto">{{ $t("stacks") }}</h1>
            <DkButton to="/compose" variant="primary" icon="plus">{{ $t("newStack") }}</DkButton>
        </div>
        <StackList filters />
    </div>
</template>

<script setup lang="ts">
/**
 * The stack list as a page, for mobile. On wider screens the list is the
 * sidebar of every page, so this redirects home.
 */
import { getCurrentInstance, watch } from "vue";
import { useRouter } from "vue-router";
import DkButton from "../components/ui/DkButton.vue";
import StackList from "../components/StackList.vue";

const router = useRouter();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

watch(() => root.isMobile, (isMobile) => {
    if (!isMobile) {
        router.replace("/");
    }
}, { immediate: true });
</script>
