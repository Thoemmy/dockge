<template>
    <div v-if="urls.length > 0" class="mb-3">
        <DkBadge v-for="(urlItem, index) in urls" :key="index" tone="secondary" class="me-2" :href="urlItem.url" target="_blank">
            {{ urlItem.display }}
        </DkBadge>
    </div>
</template>

<script setup lang="ts">
/** Links from `x-dockge.urls`, with .env variables substituted */
import { computed } from "vue";
import DkBadge from "../ui/DkBadge.vue";
import { useStackContext } from "./context";

const ctx = useStackContext();

const urls = computed(() => {
    const list = ctx.envsubstJSONConfig["x-dockge"]?.urls;
    if (!Array.isArray(list)) {
        return [];
    }

    return list.map((url: string) => {
        let display;
        try {
            const obj = new URL(url);
            let pathname = obj.pathname;
            if (pathname === "/") {
                pathname = "";
            }
            display = obj.host + pathname + obj.search;
        } catch (e) {
            display = url;
        }
        return {
            display,
            url,
        };
    });
});
</script>
