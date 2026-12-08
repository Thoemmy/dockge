<template>
    <DkModal :model-value="true" :title="job ? $t('jobEdit') : $t('jobAdd')" :busy="busy" :ok-title="$t('Save')" keep-open-on-ok :cancel-title="$t('cancel')" @ok="submit" @update:model-value="!$event && emit('close')">
        <form class="job-form" @submit.prevent="submit">
            <div>
                <label for="job-kind" class="form-label">{{ $t("jobKind") }}</label>
                <select id="job-kind" v-model="form.kind" class="form-select" :disabled="!!job">
                    <option value="backup">{{ $t("jobKind_backup") }}</option>
                    <option value="image_cleanup">{{ $t("jobKind_image_cleanup") }}</option>
                    <option value="stack_update">{{ $t("jobKind_stack_update") }}</option>
                </select>
            </div>

            <div v-if="form.kind === 'backup'" class="job-form__row">
                <div>
                    <label for="job-target-type" class="form-label">{{ $t("jobBackupOf") }}</label>
                    <select id="job-target-type" v-model="form.targetType" class="form-select" @change="form.target = ''">
                        <option value="stack">{{ $t("jobTargetStack") }}</option>
                        <option value="volume">{{ $t("jobTargetVolume") }}</option>
                    </select>
                </div>
                <div class="job-form__grow">
                    <label for="job-target" class="form-label">{{ form.targetType === "volume" ? $t("jobTargetVolume") : $t("jobTargetStack") }}</label>
                    <select id="job-target" v-model="form.target" class="form-select" required>
                        <option value="" disabled>{{ $t("jobChoose") }}</option>
                        <option v-for="name in form.targetType === 'volume' ? volumes : stacks" :key="name" :value="name">{{ name }}</option>
                    </select>
                </div>
            </div>
            <div v-if="form.kind === 'stack_update'">
                <label for="job-target" class="form-label">{{ $t("jobTargetStack") }}</label>
                <select id="job-target" v-model="form.target" class="form-select" required aria-describedby="job-update-hint">
                    <option value="" disabled>{{ $t("jobChoose") }}</option>
                    <option v-for="name in stacks" :key="name" :value="name" :disabled="gitStacks.includes(name)">{{ gitStacks.includes(name) ? $t("jobStackGit", [ name ]) : name }}</option>
                </select>
                <p id="job-update-hint" class="job-form__hint">{{ $t("jobUpdateHint") }}</p>
            </div>

            <div class="job-form__row">
                <div>
                    <label for="job-frequency" class="form-label">{{ $t("jobFrequency") }}</label>
                    <select id="job-frequency" v-model="form.frequency" class="form-select">
                        <option value="daily">{{ $t("jobDaily") }}</option>
                        <option value="weekly">{{ $t("jobWeekly") }}</option>
                    </select>
                </div>
                <div v-if="form.frequency === 'weekly'">
                    <label for="job-weekday" class="form-label">{{ $t("jobWeekday") }}</label>
                    <select id="job-weekday" v-model.number="form.weekday" class="form-select">
                        <option v-for="day in WEEK" :key="day" :value="day">{{ weekdayName(day) }}</option>
                    </select>
                </div>
                <div>
                    <label for="job-time" class="form-label">{{ $t("jobTime") }}</label>
                    <input id="job-time" v-model="form.time" type="time" class="form-control" required aria-describedby="job-time-hint">
                </div>
            </div>
            <p id="job-time-hint" class="job-form__hint">{{ timeZone ? $t("jobServerTimeZone", [ timeZone ]) : $t("jobServerTime") }}</p>

            <div v-if="form.kind === 'backup'">
                <label for="job-keep" class="form-label">{{ $t("jobKeep") }}</label>
                <input id="job-keep" v-model.number="form.keep" type="number" min="1" max="365" class="form-control job-form__number" required aria-describedby="job-keep-hint">
                <p id="job-keep-hint" class="job-form__hint">{{ form.targetType === "stack" ? $t("jobKeepHintStack") : $t("jobKeepHint") }}</p>
            </div>
            <div v-if="form.kind === 'image_cleanup'">
                <label for="job-days" class="form-label">{{ $t("jobOlderThan") }}</label>
                <input id="job-days" v-model.number="form.olderThanDays" type="number" min="0" max="3650" class="form-control job-form__number" required aria-describedby="job-days-hint">
                <p id="job-days-hint" class="job-form__hint">{{ $t("jobCleanupHint") }}</p>
            </div>
            <label v-if="form.kind === 'stack_update'" class="job-form__check">
                <input id="job-backup" v-model="form.backup" type="checkbox">
                {{ $t("jobBackupFirst") }}
            </label>

            <p v-if="error" class="job-form__error" role="alert">{{ error }}</p>
            <button type="submit" hidden />
        </form>
    </DkModal>
</template>

<script setup lang="ts">
/**
 * Add or change a scheduled job of one host: a backup of a stack or volume,
 * cleaning up unused images, or updating a stack
 */
import { getCurrentInstance, reactive, ref } from "vue";
import { useI18n } from "vue-i18n";
import DkModal from "../ui/DkModal.vue";
import type { Job } from "./jobs";

const props = defineProps<{
    endpoint: string;
    /** The job to change; none for a new one */
    job?: Job;
    stacks: string[];
    /** Stacks loaded from Git: their updates come from there */
    gitStacks: string[];
    volumes: string[];
    timeZone: string;
}>();

const emit = defineEmits<{
    (e: "close"): void;
    (e: "saved", job: Job): void;
}>();

const { t, locale } = useI18n();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

/** Monday first */
const WEEK = [ 1, 2, 3, 4, 5, 6, 0 ];

const form = reactive({
    kind: props.job?.kind ?? "backup",
    targetType: props.job?.targetType || "stack",
    target: props.job?.target ?? "",
    frequency: props.job?.frequency ?? "daily",
    time: props.job?.time ?? "03:00",
    weekday: props.job?.weekday ?? 0,
    keep: props.job?.keep ?? 7,
    olderThanDays: props.job?.olderThanDays ?? 30,
    backup: props.job?.backup ?? true,
    enabled: props.job?.enabled ?? true,
});
const busy = ref(false);
const error = ref("");

/**
 * A weekday's name in the user's language
 * @param day 0 = Sunday
 * @returns e.g. Monday
 */
function weekdayName(day: number): string {
    // 2026-01-04 was a Sunday
    return new Date(2026, 0, 4 + day).toLocaleDateString(locale.value, { weekday: "long" });
}

/** Save it on the host */
function submit() {
    busy.value = true;
    error.value = "";
    root.emitAgent(props.endpoint, "saveJob", props.job?.id ?? null, { ...form }, (res: { ok: boolean; msg?: string; msgi18n?: boolean; job?: Job }) => {
        busy.value = false;
        if (res.ok && res.job) {
            emit("saved", res.job);
        } else {
            error.value = res.msgi18n && res.msg ? t(res.msg) : res.msg ?? "";
        }
    });
}
</script>

<style scoped lang="scss">
.job-form {
    display: grid;
    gap: var(--dk-space-3);
}

.job-form__row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--dk-space-3);

    > * {
        flex: 0 1 11rem;
    }

    > .job-form__grow {
        flex: 1 1 14rem;
    }
}

.job-form__number {
    max-width: 8rem;
}

.job-form__hint {
    margin: var(--dk-space-1) 0 0;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.job-form__row + .job-form__hint {
    margin-top: calc(-1 * var(--dk-space-2));
}

.job-form__check {
    display: flex;
    align-items: center;
    gap: var(--dk-space-2);
}

.job-form__error {
    margin: 0;
    color: var(--dk-color-status-exited);
}
</style>
