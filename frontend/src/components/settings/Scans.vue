<template>
    <div class="scans-page">
        <HostPicker />

        <p v-if="!status && error" class="scans-page__error" role="alert">{{ error }}</p>

        <SettingsCard :title="$t('scanSettingsTitle')" :description="$t('scanSettingsDesc')">
            <SettingsRow v-slot="{ labelId, hintId }" :label="$t('scanEnable')" :hint="$t('scanEnableHint')">
                <DkSwitch id="scan-enabled" :model-value="settings?.enabled === true" :labelledby="labelId" :describedby="hintId" :disabled="!status" @update:model-value="save('enabled', $event)" />
            </SettingsRow>
            <SettingsRow v-slot="{ labelId, hintId }" :label="$t('scanAfterUpdate')" :hint="$t('scanAfterUpdateHint')">
                <DkSwitch id="scan-after-update" :model-value="settings?.afterUpdate !== false" :labelledby="labelId" :describedby="hintId" :disabled="!settings?.enabled" @update:model-value="save('afterUpdate', $event)" />
            </SettingsRow>
            <SettingsRow v-slot="{ labelId }" :label="$t('scanSchedule')">
                <div class="segmented" role="radiogroup" :aria-labelledby="labelId">
                    <button
                        v-for="item in SCHEDULES"
                        :key="item"
                        type="button"
                        role="radio"
                        class="segmented__item"
                        :class="{ active: settings?.schedule === item }"
                        :aria-checked="settings?.schedule === item"
                        :disabled="!settings?.enabled"
                        @click="settings?.schedule !== item && save('schedule', item)"
                    >
                        {{ $t(`scanSchedule_${item}`) }}
                    </button>
                </div>
            </SettingsRow>
            <SettingsRow :label="$t('scanTrivyImage')" :hint="$t('scanTrivyImageHint')" html-for="scan-image" stacked>
                <form class="scans-page__image" @submit.prevent="save('image', image)">
                    <input id="scan-image" v-model="image" type="text" class="form-control" autocomplete="off" spellcheck="false" :disabled="!status">
                    <DkButton type="submit" variant="outline-neutral" :disabled="!status || image.trim() === settings?.image">{{ $t("Save") }}</DkButton>
                </form>
            </SettingsRow>
        </SettingsCard>

        <SettingsCard :title="$t('scanStatusTitle')">
            <template #actions>
                <DkButton id="scan-all-now" size="sm" variant="outline-neutral" icon="shield-halved" :disabled="!settings?.enabled" :loading="starting" @click="scanAll">{{ $t("scanAllNow") }}</DkButton>
            </template>
            <SettingsRow :label="$t('scanLastRun')">
                <span class="scans-page__value">{{ status?.lastRun ? $t("timeAgo", [ ago(status.lastRun) ]) : "–" }}</span>
            </SettingsRow>
            <SettingsRow :label="$t('scanQueue')">
                <span class="scans-page__value scan-queue">{{ queueText }}</span>
            </SettingsRow>
        </SettingsCard>
    </div>
</template>

<script setup lang="ts">
/**
 * Settings → Vulnerability scans, per host: whether Kontama scans the
 * images with Trivy, after updates and on a schedule, which Trivy image it
 * runs, the last full scan, and scan all now.
 */
import { computed, getCurrentInstance, onBeforeUnmount, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import HostPicker, { hostFromRoute } from "../HostPicker.vue";
import DkButton from "../ui/DkButton.vue";
import DkSwitch from "../ui/DkSwitch.vue";
import SettingsCard from "./SettingsCard.vue";
import SettingsRow from "./SettingsRow.vue";
import { ago } from "../volumes/volumes";
import type { ScanStatus } from "../scans/scans";

const SCHEDULES = [ "off", "daily", "weekly" ] as const;

const { t } = useI18n();
const route = useRoute();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

const endpoint = computed(() => hostFromRoute(route.query.host));
const status = ref<ScanStatus | null>(null);
const settings = computed(() => status.value?.settings);
const image = ref("");
const error = ref("");
const starting = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * Take a status from the server
 * @param next Status
 */
function apply(next: ScanStatus) {
    const imageChanged = status.value?.settings.image !== next.settings.image;
    status.value = next;
    if (imageChanged) {
        image.value = next.settings.image;
    }
}

/** Load the status, and again every few seconds while scans run */
function load() {
    clearTimeout(timer);
    const key = endpoint.value;
    root.emitAgent(key, "scanStatus", (res: { ok: boolean; msg?: string; status?: ScanStatus }) => {
        if (key !== endpoint.value) {
            return;
        }
        if (res.ok && res.status) {
            apply(res.status);
            error.value = "";
            const busy = res.status.scanning !== null || res.status.queued.length > 0;
            timer = setTimeout(load, busy ? 3000 : 30_000);
        } else {
            error.value = res.msg ? t(res.msg) : t("loadFailed");
        }
    });
}

watch(endpoint, () => {
    status.value = null;
    load();
}, { immediate: true });
onBeforeUnmount(() => clearTimeout(timer));

/**
 * Save one setting at once, with a short toast
 * @param key enabled, afterUpdate, schedule or image
 * @param value New value
 */
function save(key: string, value: boolean | string) {
    root.emitAgent(endpoint.value, "setScanSetting", key, typeof value === "string" ? value.trim() : value, (res: { ok: boolean; msg?: string; msgi18n?: boolean; status?: ScanStatus }) => {
        if (res.ok && res.status) {
            apply(res.status);
            if (key === "image") {
                image.value = res.status.settings.image;
            }
            root.toastSuccess(t("Saved"));
        } else {
            root.toastRes(res);
        }
    });
}

/** Queue all images of the host */
function scanAll() {
    starting.value = true;
    root.emitAgent(endpoint.value, "scanImages", "all", (res: { ok: boolean; msg?: string; msgi18n?: boolean; queued?: number; status?: ScanStatus }) => {
        starting.value = false;
        if (res.ok && res.status) {
            apply(res.status);
            root.toastSuccess(t("scanQueuedCount", [ res.queued ?? 0 ], res.queued ?? 0));
            load();
        } else {
            root.toastRes(res);
        }
    });
}

const queueText = computed(() => {
    if (!status.value) {
        return "–";
    }
    const waiting = status.value.queued.length + (status.value.scanning ? 1 : 0);
    return waiting > 0 ? t("scanQueueCount", [ waiting ], waiting) : t("scanQueueEmpty");
});
</script>

<style scoped lang="scss">
.scans-page {
    display: flex;
    flex-direction: column;
    gap: var(--dk-space-4);
}

.scans-page__error {
    margin: 0;
    color: var(--dk-color-status-exited);
}

.scans-page__image {
    display: flex;
    gap: var(--dk-space-2);
    width: 100%;

    input {
        flex: 1;
        min-width: 0;
        font-family: var(--dk-font-mono);
        font-size: var(--dk-font-size-sm);
    }
}

.scans-page__value {
    color: var(--dk-color-text);
    font-size: var(--dk-font-size-sm);
}
</style>
