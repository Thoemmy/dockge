<template>
    <span class="sbom-menu">
        <DkMenu :label="$t('sbomDownload')" icon="download" size="sm" align="end" variant="outline-neutral" class="sbom-menu__menu">
            <DkMenuItem v-for="f in FORMATS" :key="f.key" :class="`sbom-${f.key}`" :disabled="!!making" @click="download(f.key)">{{ f.label }}</DkMenuItem>
        </DkMenu>
        <span v-if="making" class="sbom-menu__wait" role="status">
            <span class="spinner-border spinner-border-sm" aria-hidden="true" /> {{ $t("sbomMaking") }}
        </span>
    </span>
</template>

<script setup lang="ts">
/** Download an image's SBOM, CycloneDX or SPDX (see sbom.ts) */
import DkMenu from "../ui/DkMenu.vue";
import DkMenuItem from "../ui/DkMenuItem.vue";
import { SBOM_FORMATS as FORMATS, useSbomDownload } from "./sbom";

const props = defineProps<{
    endpoint: string;
    imageId: string;
}>();

const { making, download: make } = useSbomDownload();
const download = (format: string) => make(props.endpoint, props.imageId, format);
</script>

<style scoped lang="scss">
.sbom-menu {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-2);
}

.sbom-menu__wait {
    display: inline-flex;
    align-items: center;
    gap: var(--dk-space-2);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}
</style>
