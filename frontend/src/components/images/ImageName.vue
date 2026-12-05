<template>
    <div class="image-name">
        <div class="image-name__line">
            <template v-if="image.dangling">
                <span class="image-name__repo image-name__repo--none">{{ $t("untagged") }}</span>
                <span class="image-badge">{{ $t("dangling") }}</span>
            </template>
            <template v-else>
                <span class="image-name__repo">{{ repositories }}</span>
                <span v-for="tag in tags" :key="tag" class="image-tag">{{ tag }}</span>
            </template>
            <span v-if="image.update" class="image-badge image-badge--update">
                <font-awesome-icon icon="arrow-up" aria-hidden="true" /> {{ $t("updateAvailable") }}
            </span>
        </div>
        <div class="image-name__id">{{ shortId(image.id) }}</div>
    </div>
</template>

<script setup lang="ts">
/** An image's repository and tags, with its update and dangling state and short ID */
import { computed } from "vue";
import { shortId } from "./images";
import type { ImageInfo } from "./images";

const props = defineProps<{
    image: ImageInfo;
}>();

const repositories = computed(() => [ ...new Set(props.image.tags.map(tag => tag.slice(0, tag.lastIndexOf(":")))) ].join(", "));
const tags = computed(() => props.image.tags.map(tag => tag.slice(tag.lastIndexOf(":") + 1)));
</script>

<style scoped lang="scss">
.image-name__line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-1) var(--dk-space-2);
}

.image-name__repo {
    color: var(--dk-color-text-strong);
    font-weight: 600;
    word-break: break-all;
}

.image-name__repo--none {
    color: var(--dk-color-text-muted);
    font-style: italic;
    font-weight: 500;
}

.image-name__id {
    color: var(--dk-color-text-muted);
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-xs);
}

.image-tag {
    padding: 0 6px;
    border: 1px solid var(--dk-color-border);
    border-radius: var(--dk-radius-xs);
    color: var(--dk-color-text);
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-xs);
}

.image-badge {
    padding: 0 6px;
    border-radius: var(--dk-radius-pill);
    background: var(--dk-color-hover);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
    font-weight: 500;
    white-space: nowrap;
}

.image-badge--update {
    background: color-mix(in srgb, var(--dk-color-accent) 18%, transparent);
    color: var(--dk-color-accent-text);
}
</style>
