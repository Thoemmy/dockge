<template>
    <DkModal :model-value="true" :title="rule ? $t('sigRuleEdit') : $t('sigRuleAdd')" :busy="busy" :ok-title="$t('Save')" keep-open-on-ok :cancel-title="$t('cancel')" size="lg" @ok="submit" @update:model-value="!$event && emit('close')">
        <form class="sig-rule-form" @submit.prevent="submit">
            <div>
                <label for="sig-rule-pattern" class="form-label">{{ $t("sigRuleImages") }}</label>
                <input id="sig-rule-pattern" v-model="pattern" type="text" class="form-control sig-rule-form__mono" placeholder="ghcr.io/myorg/*" required autocomplete="off" spellcheck="false" aria-describedby="sig-rule-pattern-hint">
                <p id="sig-rule-pattern-hint" class="sig-rule-form__hint">
                    {{ $t("sigRuleImagesHint") }}
                    <template v-if="pattern.trim()"> · <span class="sig-rule-form__full">{{ $t("sigRuleMatches", [ fullPattern(pattern) ]) }}</span></template>
                </p>
            </div>

            <div>
                <span id="sig-rule-kind-label" class="form-label d-block">{{ $t("sigRuleKind") }}</span>
                <div class="segmented" role="radiogroup" aria-labelledby="sig-rule-kind-label">
                    <button v-for="k in KINDS" :key="k" type="button" role="radio" class="segmented__item" :class="[ { active: kind === k }, `sig-rule-kind-${k}` ]" :aria-checked="kind === k" @click="kind = k">
                        {{ $t(`sigRuleKind_${k}`) }}
                    </button>
                </div>
                <p class="sig-rule-form__hint">{{ $t(`sigRuleKindHint_${kind}`) }}</p>
            </div>

            <template v-if="kind === 'keyless'">
                <div>
                    <label for="sig-rule-issuer" class="form-label">{{ $t("sigRuleIssuer") }}</label>
                    <div class="sig-rule-form__row">
                        <input id="sig-rule-issuer" v-model="issuer" type="url" class="form-control sig-rule-form__mono" placeholder="https://token.actions.githubusercontent.com" required autocomplete="off" spellcheck="false">
                        <DkButton size="sm" variant="outline-neutral" class="sig-rule-github" :disabled="issuer === GITHUB_ISSUER" @click="issuer = GITHUB_ISSUER">GitHub Actions</DkButton>
                    </div>
                </div>
                <div>
                    <label for="sig-rule-identity" class="form-label">{{ $t("sigRuleIdentity") }}</label>
                    <input id="sig-rule-identity" v-model="identity" type="text" class="form-control sig-rule-form__mono" :placeholder="identityExample" required autocomplete="off" spellcheck="false" aria-describedby="sig-rule-identity-hint">
                    <p id="sig-rule-identity-hint" class="sig-rule-form__hint">{{ $t("sigRuleIdentityHint", [ identityExample ]) }}</p>
                </div>
                <div>
                    <div class="form-check">
                        <input id="sig-rule-require" v-model="requireSignature" class="form-check-input" type="checkbox" aria-describedby="sig-rule-require-hint">
                        <label class="form-check-label" for="sig-rule-require">{{ $t("sigRuleRequire") }}</label>
                    </div>
                    <p id="sig-rule-require-hint" class="sig-rule-form__hint">{{ $t("sigRuleRequireHint") }}</p>
                </div>
            </template>
            <div v-else>
                <label for="sig-rule-key" class="form-label">{{ $t("sigRuleKey") }}</label>
                <textarea id="sig-rule-key" v-model="publicKey" class="form-control sig-rule-form__mono" rows="5" placeholder="-----BEGIN PUBLIC KEY-----&#10;…&#10;-----END PUBLIC KEY-----" required spellcheck="false" aria-describedby="sig-rule-key-hint" />
                <p id="sig-rule-key-hint" class="sig-rule-form__hint">{{ $t("sigRuleKeyHint") }}</p>
                <details class="sig-rule-form__prov" :open="provOpen" @toggle="provOpen = ($event.target as HTMLDetailsElement).open">
                    <summary class="sig-rule-prov-toggle">{{ $t("sigRuleProv") }}</summary>
                    <div class="sig-rule-form__prov-body">
                        <p class="sig-rule-form__hint">{{ $t("sigRuleProvHint") }}</p>
                        <div>
                            <label for="sig-rule-prov-identity" class="form-label">{{ $t("sigRuleIdentity") }}</label>
                            <input id="sig-rule-prov-identity" v-model="provIdentity" type="text" class="form-control sig-rule-form__mono" :placeholder="identityExample" autocomplete="off" spellcheck="false" aria-describedby="sig-rule-prov-identity-hint">
                            <p id="sig-rule-prov-identity-hint" class="sig-rule-form__hint">{{ $t("sigRuleProvIdentityHint") }}</p>
                        </div>
                        <div>
                            <label for="sig-rule-prov-issuer" class="form-label">{{ $t("sigRuleIssuer") }}</label>
                            <div class="sig-rule-form__row">
                                <input id="sig-rule-prov-issuer" v-model="provIssuer" type="url" class="form-control sig-rule-form__mono" placeholder="https://token.actions.githubusercontent.com" autocomplete="off" spellcheck="false">
                                <DkButton size="sm" variant="outline-neutral" :disabled="provIssuer === GITHUB_ISSUER" @click="provIssuer = GITHUB_ISSUER">GitHub Actions</DkButton>
                            </div>
                        </div>
                    </div>
                </details>
            </div>

            <div>
                <label for="sig-rule-note" class="form-label">{{ $t("sigRuleNote") }}</label>
                <input id="sig-rule-note" v-model="note" type="text" class="form-control" maxlength="100" autocomplete="off">
            </div>

            <p v-if="error" class="sig-rule-form__error" role="alert">{{ error }}</p>
            <button type="submit" hidden />
        </form>
    </DkModal>
</template>

<script setup lang="ts">
/**
 * Add or change a trust rule: which images it covers, and who must have
 * signed them (keyless: certificate identity and issuer; or a public key)
 */
import { computed, getCurrentInstance, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import DkModal from "../ui/DkModal.vue";
import DkButton from "../ui/DkButton.vue";
import { fullPattern, GITHUB_ISSUER } from "../signatures/signatures";
import type { SignatureCheckStatus, SignatureRule } from "../signatures/signatures";

const props = defineProps<{
    endpoint: string;
    /** Rule to change; none to add one */
    rule?: SignatureRule;
}>();

const emit = defineEmits<{
    (e: "close"): void;
    (e: "saved", status: SignatureCheckStatus): void;
}>();

const KINDS = [ "keyless", "key" ] as const;

const { t } = useI18n();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

const pattern = ref(props.rule?.pattern ?? "");
const kind = ref<"keyless" | "key">(props.rule?.kind ?? "keyless");
const identity = ref(props.rule?.identity ?? "");
const issuer = ref(props.rule?.issuer ?? GITHUB_ISSUER);
const publicKey = ref(props.rule?.publicKey ?? "");
const provIdentity = ref(props.rule?.provIdentity ?? "");
const provIssuer = ref(props.rule?.provIssuer || GITHUB_ISSUER);
const provOpen = ref(!!props.rule?.provIdentity);
const requireSignature = ref(!!props.rule?.requireSignature);
const note = ref(props.rule?.note ?? "");
const busy = ref(false);
const error = ref("");

// An error belongs to what was sent: it goes once a field changes
watch([ pattern, kind, identity, issuer, publicKey, provIdentity, provIssuer, requireSignature, note ], () => {
    error.value = "";
});

/** An identity that fits the pattern, e.g. ^https://github.com/myorg/.* for ghcr.io/myorg/* */
const identityExample = computed(() => {
    const owner = /^ghcr\.io\/([^/*]+)/.exec(fullPattern(pattern.value || "ghcr.io/myorg/*"))?.[1] ?? "myorg";
    return `^https://github.com/${owner}/.*`;
});

/** Save; on an error the dialog stays open and says why */
function submit() {
    if (busy.value) {
        return;
    }
    busy.value = true;
    error.value = "";
    root.emitAgent(props.endpoint, "saveSignatureRule", {
        id: props.rule?.id,
        pattern: pattern.value.trim(),
        kind: kind.value,
        identity: identity.value.trim(),
        issuer: issuer.value.trim(),
        publicKey: publicKey.value.trim(),
        provIdentity: kind.value === "key" ? provIdentity.value.trim() : "",
        provIssuer: kind.value === "key" && provIdentity.value.trim() ? provIssuer.value.trim() : "",
        requireSignature: kind.value === "keyless" && requireSignature.value,
        note: note.value.trim(),
    }, (res: { ok: boolean; msg?: string; msgi18n?: boolean; status?: SignatureCheckStatus }) => {
        busy.value = false;
        if (res.ok && res.status) {
            root.toastSuccess(t("Saved"));
            emit("saved", res.status);
            emit("close");
        } else {
            error.value = res.msg ? (res.msgi18n ? t(res.msg) : res.msg) : t("loadFailed");
        }
    });
}
</script>

<style scoped lang="scss">
.sig-rule-form {
    display: flex;
    flex-direction: column;
    gap: var(--dk-space-3);
}

.sig-rule-form__mono {
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-sm);
}

.sig-rule-form__row {
    display: flex;
    gap: var(--dk-space-2);

    input {
        flex: 1;
        min-width: 0;
    }
}

.sig-rule-form__hint {
    margin: var(--dk-space-1) 0 0;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
    overflow-wrap: anywhere;
}

.sig-rule-form__prov {
    margin-top: var(--dk-space-3);
    padding: var(--dk-space-2) var(--dk-space-3);
    border: 1px solid var(--dk-color-border);
    border-radius: var(--dk-radius-sm);

    summary {
        cursor: pointer;
        font-size: var(--dk-font-size-sm);
        font-weight: 600;
    }
}

.sig-rule-form__prov-body {
    display: flex;
    flex-direction: column;
    gap: var(--dk-space-3);
    padding: var(--dk-space-1) 0 var(--dk-space-2);

    > .sig-rule-form__hint {
        margin: 0;
    }
}

.sig-rule-form__full {
    font-family: var(--dk-font-mono);
}

.sig-rule-form__error {
    margin: 0;
    padding: var(--dk-space-2) var(--dk-space-3);
    border-radius: var(--dk-radius-sm);
    background: color-mix(in srgb, var(--dk-color-status-exited) 12%, transparent);
    color: var(--dk-color-status-exited);
    font-size: var(--dk-font-size-sm);
    overflow-wrap: anywhere;
}
</style>
