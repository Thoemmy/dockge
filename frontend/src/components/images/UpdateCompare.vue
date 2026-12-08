<template>
    <div class="upd-compare">
        <p v-if="state?.running" class="upd-compare__line upd-compare__running">
            <font-awesome-icon icon="spinner" spin aria-hidden="true" /> {{ $t("updComparing", [ targetTag ]) }}
        </p>
        <template v-else-if="result">
            <p class="upd-compare__line upd-compare__summary">
                <i18n-t :keypath="fixedCritical > 0 ? 'updCompareFixesCritical' : 'updCompareFixes'" tag="span">
                    <template #n><b :class="{ 'upd-compare__fixed': fixedTotal > 0 }">{{ fixedTotal }}</b></template>
                    <template #critical>{{ fixedCritical }}</template>
                </i18n-t>
                <span aria-hidden="true">·</span>
                <i18n-t keypath="updCompareNew" tag="span">
                    <template #n><b :class="{ 'upd-compare__added': addedTotal > 0 }">{{ addedTotal }}</b></template>
                </i18n-t>
            </p>
            <p v-if="downloadText" class="upd-compare__size">{{ downloadText }}</p>
        </template>
        <p v-if="state?.error && !state.running" class="upd-compare__error">{{ $t("updCompareFailed", [ state.error ]) }}</p>
        <div v-if="!state?.running && !result">
            <DkButton id="image-compare" size="sm" variant="outline-neutral" icon="shield-halved" :disabled="starting" @click="start">{{ $t("updCompareAction") }}</DkButton>
        </div>

        <DkModal :model-value="open" :title="$t('updCompareTitle', [ currentTag, targetTag ])" size="lg" scrollable hide-footer @update:model-value="emit('update:open', $event)">
            <div v-if="result" class="upd-compare__dialog">
                <p class="upd-compare__meta">
                    {{ $t("updComparedAgo", [ ago(result.comparedAt) ]) }}
                    <template v-if="downloadText"> · {{ downloadText }}</template>
                    <DkButton id="image-compare-again" size="sm" variant="outline-neutral" icon="rotate" :disabled="state?.running || starting" @click="start">{{ $t("updCompareAgain") }}</DkButton>
                </p>
                <p class="upd-compare__meta upd-compare__counted">{{ $t("updCountedByCve", [ result.currentTotal, currentTag, result.nextTotal, targetTag ]) }}</p>
                <section v-for="part in parts" :key="part.key" :class="`upd-compare__part upd-compare__part--${part.key}`">
                    <h3 class="upd-compare__head">{{ part.title }}</h3>
                    <p v-if="part.list.length === 0" class="upd-compare__none">{{ $t("updCompareNone") }}</p>
                    <ul v-else class="upd-compare__list">
                        <li v-for="f in part.list" :key="f.id">
                            <span class="scan-sev" :class="`scan-sev--${f.severity}`">{{ $t(`severity_${f.severity}`) }}</span>
                            <a v-if="f.url" :href="f.url" target="_blank" rel="noopener noreferrer" class="upd-compare__id">{{ f.id }}</a>
                            <span v-else class="upd-compare__id">{{ f.id }}</span>
                            <span class="upd-compare__pkg">{{ f.pkg }}</span>
                            <span class="upd-compare__title">{{ f.title }}</span>
                        </li>
                    </ul>
                </section>
            </div>
        </DkModal>
    </div>
</template>

<script setup lang="ts">
/**
 * What an update fixes: on request the newer image is scanned from the
 * registry and compared with this one by CVE. Shows the counts and the
 * download size in the update card; the dialog (open) lists the CVEs.
 */
import { computed, getCurrentInstance, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import DkButton from "../ui/DkButton.vue";
import DkModal from "../ui/DkModal.vue";
import { tagOf } from "./images";
import type { CompareState } from "./images";
import { ago } from "../volumes/volumes";
import { formatBytes } from "../stack/stackDetails";

const props = defineProps<{
    endpoint: string;
    imageId: string;
    /** The tag this image has, for the dialog title */
    currentTag: string;
    /** The update check changed: load again */
    checkKey: string;
    open: boolean;
}>();
const emit = defineEmits<{
    (e: "update:open", value: boolean): void;
    (e: "state", value: CompareState | null): void;
}>();

const { t } = useI18n();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

const state = ref<CompareState | null>(null);
const starting = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

const result = computed(() => state.value?.result ?? null);
const targetTag = computed(() => state.value?.target ? tagOf(state.value.target) : "");
const total = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);
const fixedTotal = computed(() => result.value ? total(result.value.fixedCounts) : 0);
const addedTotal = computed(() => result.value ? total(result.value.addedCounts) : 0);
const downloadText = computed(() => {
    const r = result.value;
    if (!r) {
        return "";
    }
    if (r.downloadBytes === 0) {
        return t("updDownloadNone");
    }
    if (r.downloadBytes !== null) {
        return t("updDownloadOf", [ formatBytes(r.downloadBytes), formatBytes(r.totalBytes ?? 0) ]);
    }
    return r.totalBytes ? t("updDownloadUpTo", [ formatBytes(r.totalBytes) ]) : "";
});
const fixedCritical = computed(() => result.value?.fixedCounts.critical ?? 0);
const parts = computed(() => result.value ? [
    { key: "fixed",
        title: t("updCompareFixed", [ result.value.fixed.length ]),
        list: result.value.fixed },
    { key: "added",
        title: t("updCompareAdded", [ result.value.added.length ]),
        list: result.value.added },
] : []);

/** Load the comparison; again every few seconds while it runs */
function load() {
    clearTimeout(timer);
    const key = `${props.endpoint} ${props.imageId}`;
    root.emitAgent(props.endpoint, "updateCompare", props.imageId, (res: { ok: boolean; compare?: CompareState }) => {
        if (key !== `${props.endpoint} ${props.imageId}`) {
            return;
        }
        state.value = res.ok ? res.compare ?? null : null;
        emit("state", state.value);
        if (state.value?.running) {
            timer = setTimeout(load, 2000);
        }
    });
}

/** Scan the newer image and compare */
function start() {
    starting.value = true;
    root.emitAgent(props.endpoint, "compareUpdate", props.imageId, (res: { ok: boolean; msg?: string; msgi18n?: boolean; compare?: CompareState }) => {
        starting.value = false;
        if (res.ok && res.compare) {
            state.value = res.compare;
            emit("state", state.value);
            clearTimeout(timer);
            timer = setTimeout(load, 1500);
        } else {
            root.toastRes(res);
        }
    });
}

watch(() => [ props.endpoint, props.imageId, props.checkKey ], load, { immediate: true });
onBeforeUnmount(() => clearTimeout(timer));
</script>

<style scoped lang="scss">
@import "../scans/scan-table.scss";

.upd-compare {
    display: grid;
    gap: var(--dk-space-1);
}

.upd-compare__line,
.upd-compare__size,
.upd-compare__error,
.upd-compare__meta,
.upd-compare__none {
    margin: 0;
    font-size: var(--dk-font-size-sm);
}

.upd-compare__summary {
    display: flex;
    flex-wrap: wrap;
    gap: var(--dk-space-1);
    color: var(--dk-color-text);
    font-weight: 500;

    b {
        color: var(--dk-color-text-strong);
        font-weight: 700;
    }
}

.upd-compare__summary b.upd-compare__fixed {
    color: var(--dk-color-status-active);
}

.upd-compare__summary b.upd-compare__added {
    color: #e8590c;
}

.upd-compare__running,
.upd-compare__size,
.upd-compare__meta,
.upd-compare__none {
    color: var(--dk-color-text-muted);
}

.upd-compare__error {
    color: var(--dk-color-status-exited);
}

.upd-compare__dialog {
    display: grid;
    gap: var(--dk-space-4);
}

.upd-compare__meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-2);

    :deep(.dk-btn), :deep(button) {
        margin-left: auto;
    }
}

.upd-compare__head {
    margin: 0 0 var(--dk-space-2);
    color: var(--dk-color-text-strong);
    font-size: var(--dk-font-size-md);
    font-weight: 600;
}

.upd-compare__list {
    display: grid;
    gap: var(--dk-space-1);
    margin: 0;
    padding: 0;
    list-style: none;

    li {
        display: grid;
        grid-template-columns: 5.5rem 9.5rem minmax(0, 8rem) minmax(0, 1fr);
        gap: var(--dk-space-2);
        align-items: baseline;
        padding: var(--dk-space-1) 0;
        border-bottom: 1px solid var(--dk-color-border);
        font-size: var(--dk-font-size-sm);
    }
}

.upd-compare__id {
    font-family: var(--dk-font-mono, monospace);
    white-space: nowrap;
}

.upd-compare__pkg,
.upd-compare__title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.upd-compare__pkg {
    color: var(--dk-color-text-muted);
}

@media (max-width: 767px) {
    .upd-compare__list li {
        grid-template-columns: 5.5rem 1fr;
    }

    .upd-compare__pkg,
    .upd-compare__title {
        grid-column: 2;
    }
}
</style>
