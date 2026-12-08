<template>
    <span v-if="checking" class="sig-badge sig-badge--muted" role="status">
        <font-awesome-icon icon="spinner" spin aria-hidden="true" /> <span v-if="!iconOnly">{{ $t("sigChecking") }}</span>
    </span>
    <span v-else-if="signature" class="sig-badge" :class="`sig-badge--${look.tone} sig-badge--${key}`" :title="detail" :aria-label="iconOnly ? `${$t(`sigStatus_${key}`)}. ${detail}` : undefined">
        <font-awesome-icon :icon="look.icon" aria-hidden="true" /> <span v-if="!iconOnly">{{ $t(`sigStatus_${key}`) }}</span>
    </span>
    <span v-else class="sig-badge sig-badge--muted sig-badge--none">{{ iconOnly ? "–" : $t("sigNotChecked") }}</span>
</template>

<script setup lang="ts">
/** An image's signature check in a few words: verified, signed, not signed, ... */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { SIGNATURE_LOOK, signatureKey } from "./signatures";
import type { ImageSignature } from "./signatures";

const props = defineProps<{
    signature?: ImageSignature | null;
    /** In the check queue */
    checking?: boolean;
    /** Only the icon, the words in the tooltip */
    iconOnly?: boolean;
    /** The signature alone: an attested image shows as not signed */
    raw?: boolean;
}>();

const { t } = useI18n();
const key = computed(() => props.signature ? signatureKey(props.signature, props.raw) : "unsigned");
const look = computed(() => SIGNATURE_LOOK[key.value]);

/** Who signed, or why not, for the tooltip */
const detail = computed(() => {
    const sig = props.signature;
    if (!sig) {
        return "";
    }
    const main = (() => {
        switch (sig.status) {
            case "verified": return sig.signer === "key" ? t("sigByKey", [ sig.rule ]) : t("sigBy", [ sig.signer ]);
            case "signed": return t("sigNoRule");
            case "invalid": return t("sigInvalidBecause", [ sig.message ]);
            case "unsigned":
                if (key.value === "attested") {
                    return t("sigAttestedHint");
                }
                return sig.rule ? t("sigRuleExpects", [ sig.rule ]) : t("sigUnsignedHint");
            case "local": return t("sigLocalHint");
            default: return sig.message;
        }
    })();
    const prov = sig.provenance;
    return prov ? `${main}\n${t("provTitle")}: ${t(`provStatus_${prov.status}`)}${prov.repository ? " (" + prov.repository + ")" : ""}` : main;
});
</script>

<style scoped lang="scss">
.sig-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: var(--dk-font-size-xs);
    white-space: nowrap;

    &--good {
        color: var(--dk-color-status-active);
    }

    &--info {
        color: var(--dk-color-text);
    }

    &--bad {
        color: var(--dk-color-status-exited);
    }

    &--warn {
        color: var(--dk-color-maintenance);
    }

    &--muted {
        color: var(--dk-color-text-muted);
    }
}
</style>
