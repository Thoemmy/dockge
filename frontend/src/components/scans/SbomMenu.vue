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
/**
 * Download an image's SBOM, CycloneDX or SPDX. The agent lets Trivy make
 * the file first (this can take a minute), then the browser downloads it
 * with the ticket it got back (backend/sbom.ts).
 */
import { getCurrentInstance, ref } from "vue";
import { useI18n } from "vue-i18n";
import DkMenu from "../ui/DkMenu.vue";
import DkMenuItem from "../ui/DkMenuItem.vue";
import { backupTransferURL } from "../volumes/volumes";

const props = defineProps<{
    endpoint: string;
    imageId: string;
}>();

const FORMATS = [
    {
        key: "cyclonedx",
        label: "CycloneDX (JSON)",
    },
    {
        key: "spdx",
        label: "SPDX (JSON)",
    },
];

const { t } = useI18n();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;
const making = ref("");

/**
 * Make and download the SBOM
 * @param format cyclonedx or spdx
 */
function download(format: string) {
    making.value = format;
    root.emitAgent(props.endpoint, "sbomTicket", props.imageId, format, (res: { ok: boolean; msg?: string; ticket?: string; file?: string }) => {
        making.value = "";
        if (!res.ok || !res.ticket) {
            // Trivy's own message is not a translation key
            root.toastError(res.msg === "scansOff" ? t("scansOff") : t("sbomFailed", [ res.msg ?? "" ]));
            return;
        }
        const link = document.createElement("a");
        link.href = backupTransferURL("download", res.ticket, props.endpoint, undefined, "sbom");
        link.download = res.file ?? `sbom-${format}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
    });
}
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
