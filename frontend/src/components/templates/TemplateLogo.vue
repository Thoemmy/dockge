<template>
    <span class="template-logo" :style="{ '--size': `${size}px` }" aria-hidden="true">
        <img v-if="src && !failed" :src="src" alt="" loading="lazy" referrerpolicy="no-referrer" @error="failed = true">
        <span v-else class="template-logo__letter">{{ (title || "?").trim().charAt(0).toUpperCase() }}</span>
    </span>
</template>

<script setup lang="ts">
/** A template's logo from the catalog, or its first letter when there is none or it doesn't load */
import { ref, watch } from "vue";

const props = withDefaults(defineProps<{
    src: string;
    title: string;
    size?: string | number;
}>(), {
    size: 40,
});

const failed = ref(false);
watch(() => props.src, () => {
    failed.value = false;
});
</script>

<style scoped lang="scss">
.template-logo {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: var(--size);
    height: var(--size);
    overflow: hidden;
    border-radius: var(--dk-radius-sm);
    background: var(--dk-color-hover);

    img {
        width: 80%;
        height: 80%;
        object-fit: contain;
    }
}

.template-logo__letter {
    color: var(--dk-color-text-muted);
    font-size: calc(var(--size) * 0.45);
    font-weight: 600;
}
</style>
