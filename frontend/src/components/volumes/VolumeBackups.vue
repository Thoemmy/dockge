<template>
    <DkModal :model-value="true" :title="$t('backupsOf', [ volume.name ])" size="lg" hide-footer :busy="!!working" @update:model-value="!$event && emit('close')">
        <div class="volume-backups__head">
            <p class="volume-backups__where">{{ $t("backupsStoredIn") }} <code>data/backups/volumes/{{ volume.name }}/</code></p>
            <DkButton size="sm" variant="primary" icon="box-archive" :loading="working === 'backup'" :disabled="!!working" @click="backup">{{ $t("backUpNow") }}</DkButton>
        </div>

        <p v-if="inUse" class="volume-backups__warn">
            <font-awesome-icon icon="circle-info" aria-hidden="true" />
            {{ $t("restoreNeedsStop", [ runningUsers ]) }}
        </p>

        <p v-if="loading" class="volume-backups__empty">{{ $t("loading") }}</p>
        <p v-else-if="backups.length === 0" class="volume-backups__empty">{{ $t("noBackupsYet") }}</p>
        <ul v-else class="volume-backups">
            <li v-for="item in backups" :key="item.id" class="volume-backup">
                <div class="volume-backup__main">
                    <span class="volume-backup__time" :title="item.createdAt">{{ localDateTime(item.createdAt) }}</span>
                    <span class="volume-backup__meta">
                        {{ $t("timeAgo", [ ago(item.createdAt) ]) }} · {{ formatBytes(item.sizeBytes) }}
                        <span class="volume-backup__reason" :class="`volume-backup__reason--${item.reason}`">{{ $t(`backupReason_${item.reason}`) }}</span>
                    </span>
                </div>
                <div class="volume-backup__actions">
                    <template v-if="confirming === item.id">
                        <span class="volume-backup__confirm">{{ $t("restoreConfirm") }}</span>
                        <DkButton size="sm" variant="danger" :loading="working === 'restore'" :disabled="!!working && working !== 'restore'" @click="restore(item)">{{ $t("restore") }}</DkButton>
                        <DkButton size="sm" variant="secondary" :disabled="!!working" @click="confirming = ''">{{ $t("cancel") }}</DkButton>
                    </template>
                    <template v-else>
                        <DkButton size="sm" variant="outline-neutral" icon="rotate-left" :disabled="!!working || inUse" :title="inUse ? $t('restoreNeedsStop', [ runningUsers ]) : undefined" @click="confirming = item.id">{{ $t("restore") }}</DkButton>
                        <DkButton size="sm" variant="outline-neutral" icon="trash" :disabled="!!working" :title="$t('deleteBackup')" :aria-label="$t('deleteBackup')" @click="remove(item)" />
                    </template>
                </div>
            </li>
        </ul>
    </DkModal>
</template>

<script setup lang="ts">
/**
 * One volume's backups: back up now, restore one (when no running
 * container mounts the volume; a safety backup is made first), delete one
 */
import { computed, getCurrentInstance, ref } from "vue";
import { useI18n } from "vue-i18n";
import DkButton from "../ui/DkButton.vue";
import DkModal from "../ui/DkModal.vue";
import { ago } from "./volumes";
import type { VolumeBackup, VolumeInfo } from "./volumes";
import { formatBytes, localDateTime } from "../stack/stackDetails";

const props = defineProps<{
    volume: VolumeInfo;
    endpoint: string;
}>();

const emit = defineEmits<{
    (e: "close"): void;
    /** Backups or the volume's content changed */
    (e: "changed"): void;
}>();

const { t } = useI18n();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

const backups = ref<VolumeBackup[]>([]);
const loading = ref(true);
const working = ref("");
const confirming = ref("");

const running = computed(() => props.volume.users.filter(user => user.running));
const inUse = computed(() => running.value.length > 0);
const runningUsers = computed(() => [ ...new Set(running.value.map(user => user.project || user.container)) ].join(", "));

/** Load the list */
function load() {
    root.emitAgent(props.endpoint, "volumeBackups", props.volume.name, (res: { ok: boolean; msg?: string; backups?: VolumeBackup[] }) => {
        loading.value = false;
        if (res.ok) {
            backups.value = res.backups ?? [];
        } else {
            root.toastRes(res);
        }
    });
}
load();

/** Back up now */
function backup() {
    working.value = "backup";
    root.emitAgent(props.endpoint, "backupVolume", props.volume.name, (res: { ok: boolean; msg?: string; backup?: VolumeBackup }) => {
        working.value = "";
        if (res.ok) {
            root.toastSuccess(t("backedUpVolume", [ props.volume.name, formatBytes(res.backup?.sizeBytes ?? 0) ]));
            load();
            emit("changed");
        } else {
            root.toastRes(res);
        }
    });
}

/**
 * Restore a backup
 * @param item Backup
 */
function restore(item: VolumeBackup) {
    working.value = "restore";
    root.emitAgent(props.endpoint, "restoreVolume", props.volume.name, item.id, (res: { ok: boolean; msg?: string }) => {
        working.value = "";
        confirming.value = "";
        root.toastRes(res);
        if (res.ok) {
            load();
            emit("changed");
        }
    });
}

/**
 * Delete a backup
 * @param item Backup
 */
function remove(item: VolumeBackup) {
    working.value = "delete";
    root.emitAgent(props.endpoint, "deleteVolumeBackup", props.volume.name, item.id, (res: { ok: boolean; msg?: string }) => {
        working.value = "";
        if (res.ok) {
            backups.value = backups.value.filter(other => other.id !== item.id);
            emit("changed");
        } else {
            root.toastRes(res);
        }
    });
}
</script>

<style scoped lang="scss">
.volume-backups__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--dk-space-2) var(--dk-space-3);
    margin-bottom: var(--dk-space-3);
}

.volume-backups__where {
    margin: 0;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);

    code {
        word-break: break-all;
    }
}

.volume-backups__warn {
    padding: var(--dk-space-2) var(--dk-space-3);
    border-radius: var(--dk-radius-sm);
    background: var(--dk-color-hover);
    font-size: var(--dk-font-size-sm);
}

.volume-backups__empty {
    margin: var(--dk-space-4) 0;
    color: var(--dk-color-text-muted);
    text-align: center;
}

.volume-backups {
    margin: 0;
    padding: 0;
    list-style: none;
}

.volume-backup {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--dk-space-2) var(--dk-space-3);
    padding: var(--dk-space-3) 0;
    border-top: 1px solid var(--dk-color-border);
}

.volume-backup__main {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.volume-backup__time {
    color: var(--dk-color-text-strong);
    font-weight: 500;
}

.volume-backup__meta {
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.volume-backup__reason {
    margin-left: var(--dk-space-1);
    padding: 0 6px;
    border-radius: var(--dk-radius-pill);
    background: var(--dk-color-hover);
    font-weight: 500;
}

.volume-backup__reason--before-update,
.volume-backup__reason--before-deploy {
    background: color-mix(in srgb, var(--dk-color-accent) 18%, transparent);
    color: var(--dk-color-accent-text);
}

.volume-backup__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-1);
}

.volume-backup__confirm {
    margin-right: var(--dk-space-1);
    font-size: var(--dk-font-size-sm);
}
</style>
