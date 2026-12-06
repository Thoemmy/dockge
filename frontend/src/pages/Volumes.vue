<template>
    <div class="volumes-page">
        <header class="volumes-page__head">
            <h1 class="volumes-page__title">{{ $t("volumes") }}</h1>
            <HostPicker />
            <StorageSwitch v-if="$root.isMobile" />
        </header>

        <FilterTiles v-model="filter" :tiles="tiles" :aria-label="$t('filterVolumes')" />

        <section class="dk-panel mb-4" aria-labelledby="volumes-title">
            <header class="dk-panel__head volumes-toolbar">
                <h2 id="volumes-title" class="visually-hidden">{{ $t("volumes") }}</h2>
                <div class="volumes-toolbar__search">
                    <font-awesome-icon icon="search" class="volumes-toolbar__search-icon" aria-hidden="true" />
                    <input v-model="search" type="search" class="form-control form-control-sm" :placeholder="$t('searchVolumes')" :aria-label="$t('searchVolumes')">
                </div>
                <span class="volumes-toolbar__hint">{{ $t("volumeSizesHint") }}</span>
                <DkButton size="sm" variant="outline-neutral" icon="rotate" :disabled="loading" :title="$t('measureNow')" :aria-label="$t('measureNow')" @click="load(true)" />
                <DkButton size="sm" variant="outline-neutral" icon="plus" @click="openCreate">{{ $t("createVolume") }}</DkButton>
            </header>

            <p v-if="loading && volumes.length === 0" class="dk-panel__empty">{{ $t("loading") }}</p>
            <p v-else-if="error" class="dk-panel__empty">{{ error }}</p>
            <p v-else-if="shown.length === 0" class="dk-panel__empty">{{ volumes.length === 0 ? $t("noVolumes") : $t("noMatchingVolumes") }}</p>

            <table v-else-if="!$root.isMobile" class="volumes-table">
                <thead>
                    <tr>
                        <th scope="col">{{ $tc("volume", 1) }}</th>
                        <th scope="col" class="num">{{ $t("size") }}</th>
                        <th scope="col">{{ $t("Status") }}</th>
                        <th scope="col">{{ $t("mountedIn") }}</th>
                        <th scope="col">{{ $t("backups") }}</th>
                        <th scope="col"><span class="visually-hidden">{{ $t("actions") }}</span></th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="vol in shown" :key="vol.name">
                        <th scope="row" class="volumes-table__name">
                            <VolumeName :volume="vol" :endpoint="endpoint" />
                        </th>
                        <td class="num">{{ vol.sizeBytes < 0 ? "—" : formatBytes(vol.sizeBytes) }}</td>
                        <td><MountStatus :status="vol.status" /></td>
                        <td><MountUsers :users="vol.users" :endpoint="endpoint" /></td>
                        <td>
                            <button type="button" class="volumes-table__backups" @click="openBackups(vol)">
                                <template v-if="vol.backups > 0">{{ $tc("backupCount", vol.backups, [ vol.backups ]) }} · {{ $t("timeAgo", [ ago(vol.lastBackup as string) ]) }}</template>
                                <template v-else>{{ $t("noBackups") }}</template>
                            </button>
                        </td>
                        <td class="volumes-table__actions">
                            <DkButton size="sm" variant="outline-neutral" icon="box-archive" :disabled="!!working" :title="$t('backUpNow')" :aria-label="`${$t('backUpNow')}: ${vol.name}`" @click="backup(vol)" />
                            <DkButton v-if="vol.status === 'unused'" size="sm" variant="outline-neutral" icon="trash" :disabled="!!working" :title="$t('deleteVolume')" :aria-label="`${$t('deleteVolume')}: ${vol.name}`" @click="openDelete(vol)" />
                        </td>
                    </tr>
                </tbody>
            </table>

            <ul v-else class="volume-cards">
                <li v-for="vol in shown" :key="vol.name" class="volume-card">
                    <div class="volume-card__top">
                        <VolumeName :volume="vol" :endpoint="endpoint" />
                        <DkMenu align="end" size="sm" icon="ellipsis" :aria-label="$t('volumeActions', [ vol.name ])">
                            <DkMenuItem icon="box-archive" :disabled="!!working" @click="backup(vol)">{{ $t("backUpNow") }}</DkMenuItem>
                            <DkMenuItem icon="clock-rotate-left" @click="openBackups(vol)">{{ $t("backups") }}</DkMenuItem>
                            <DkMenuItem v-if="vol.status === 'unused'" icon="trash" danger @click="openDelete(vol)">{{ $t("deleteVolume") }}</DkMenuItem>
                        </DkMenu>
                    </div>
                    <div class="volume-card__meta">
                        <MountStatus :status="vol.status" />
                        <span>{{ vol.sizeBytes < 0 ? "—" : formatBytes(vol.sizeBytes) }}</span>
                        <span v-if="vol.backups > 0">{{ $tc("backupCount", vol.backups, [ vol.backups ]) }}</span>
                    </div>
                    <MountUsers :users="vol.users" :endpoint="endpoint" />
                </li>
            </ul>
        </section>

        <!-- Host folders containers mount -->
        <section v-if="binds.length > 0" class="dk-panel" aria-labelledby="binds-title">
            <header class="dk-panel__head">
                <h2 id="binds-title" class="dk-panel__title">{{ $t("hostFolders") }} <span class="dk-panel__count">{{ binds.length }}</span></h2>
                <span class="dk-panel__hint">{{ $t("hostFoldersHint") }}</span>
            </header>
            <table v-if="!$root.isMobile" class="volumes-table">
                <thead>
                    <tr>
                        <th scope="col">{{ $t("hostPath") }}</th>
                        <th scope="col">{{ $t("Status") }}</th>
                        <th scope="col">{{ $t("mountedIn") }}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="bind in binds" :key="bind.source">
                        <th scope="row" class="volumes-mono volumes-table__path">{{ bind.source }}</th>
                        <td><MountStatus :status="bind.status" /></td>
                        <td><MountUsers :users="bind.users" :endpoint="endpoint" /></td>
                    </tr>
                </tbody>
            </table>
            <ul v-else class="volume-cards">
                <li v-for="bind in binds" :key="bind.source" class="volume-card">
                    <div class="volume-card__top">
                        <span class="volumes-mono volumes-table__path">{{ bind.source }}</span>
                        <MountStatus :status="bind.status" />
                    </div>
                    <MountUsers :users="bind.users" :endpoint="endpoint" />
                </li>
            </ul>
        </section>

        <!-- Create -->
        <DkModal v-model="showCreate" :title="$t('createVolume')" :ok-title="$t('create')" keep-open-on-ok :busy="working === 'create'" @ok="createVolume">
            <form @submit.prevent="createVolume">
                <label for="volume-name" class="form-label">{{ $t("volumeName") }}</label>
                <input id="volume-name" v-model="newName" class="form-control volumes-mono" required pattern="[a-zA-Z0-9][a-zA-Z0-9_.\-]*" autocomplete="off">
                <p class="form-text mb-0">{{ $t("createVolumeHint") }}</p>
            </form>
        </DkModal>

        <!-- Delete: type the name, it deletes data -->
        <DkModal
            :model-value="!!deleteTarget"
            :title="$t('deleteVolume')"
            :ok-title="$t('deleteVolume')"
            ok-variant="danger"
            keep-open-on-ok
            :busy="working === 'delete'"
            @update:model-value="deleteTarget = $event ? deleteTarget : null"
            @ok="deleteVolume"
        >
            <i18n-t keypath="deleteVolumeMsg" tag="p">
                <template #name><code class="volumes-delete__name">{{ deleteTarget?.name }}</code></template>
                <template #size>{{ formatBytes(Math.max(0, deleteTarget?.sizeBytes ?? 0)) }}</template>
            </i18n-t>
            <p v-if="deleteTarget && deleteTarget.backups > 0" class="mb-3">{{ $tc("deleteVolumeBackupsStay", deleteTarget.backups, [ deleteTarget.backups ]) }}</p>
            <i18n-t keypath="typeNameToConfirm" tag="label" for="delete-confirm" class="form-label">
                <template #name><code class="volumes-delete__name">{{ deleteTarget?.name }}</code></template>
            </i18n-t>
            <input id="delete-confirm" v-model="deleteConfirm" class="form-control volumes-mono" autocomplete="off" @keydown.enter.prevent="deleteVolume">
        </DkModal>

        <!-- Backups of one volume -->
        <VolumeBackups
            v-if="backupsOf"
            :volume="backupsOf"
            :endpoint="endpoint"
            @close="backupsOf = null"
            @changed="load()"
        />
    </div>
</template>

<script setup lang="ts">
/**
 * The volumes of a host: size, mount status, the containers and stacks
 * that mount them, their backups; creating, backing up and deleting
 * volumes. Below, the host folders containers mount.
 */
import { computed, getCurrentInstance, onBeforeUnmount, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import DkButton from "../components/ui/DkButton.vue";
import DkMenu from "../components/ui/DkMenu.vue";
import DkMenuItem from "../components/ui/DkMenuItem.vue";
import DkModal from "../components/ui/DkModal.vue";
import HostPicker, { hostFromRoute } from "../components/HostPicker.vue";
import FilterTiles from "../components/FilterTiles.vue";
import VolumeName from "../components/volumes/VolumeName.vue";
import MountStatus from "../components/volumes/MountStatus.vue";
import MountUsers from "../components/volumes/MountUsers.vue";
import VolumeBackups from "../components/volumes/VolumeBackups.vue";
import StorageSwitch from "../components/volumes/StorageSwitch.vue";
import { ago } from "../components/volumes/volumes";
import type { BindMount, VolumeInfo } from "../components/volumes/volumes";
import { formatBytes } from "../components/stack/stackDetails";

type Filter = "all" | "mounted" | "idle" | "unused" | "backedUp";

const { t } = useI18n();
const route = useRoute();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

const endpoint = computed(() => hostFromRoute(route.query.host));

const volumes = ref<VolumeInfo[]>([]);
const binds = ref<BindMount[]>([]);
const backupBytes = ref(0);
const loading = ref(false);
const error = ref("");
/** What runs now: create, delete, or the name of a volume being backed up */
const working = ref("");
let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * Load the list, and again every minute
 * @param fresh Measure the sizes now
 */
function load(fresh = false) {
    clearTimeout(timer);
    loading.value = true;
    const key = endpoint.value;
    root.emitAgent(key, "volumeList", fresh, (res: { ok: boolean; msg?: string; volumes?: VolumeInfo[]; binds?: BindMount[]; backupBytes?: number }) => {
        if (key !== endpoint.value) {
            return;
        }
        loading.value = false;
        if (res.ok) {
            volumes.value = res.volumes ?? [];
            binds.value = res.binds ?? [];
            backupBytes.value = res.backupBytes ?? 0;
            error.value = "";
        } else {
            error.value = res.msg ?? t("loadFailed");
        }
        timer = setTimeout(load, 60 * 1000);
    });
}

watch(endpoint, () => {
    volumes.value = [];
    binds.value = [];
    load();
}, { immediate: true });
onBeforeUnmount(() => clearTimeout(timer));

// Filters
const filter = ref<Filter>("all");
// ?search= from a link (the Files tab of a stack)
const search = ref(typeof route.query.search === "string" ? route.query.search : "");
const sum = (list: VolumeInfo[]) => list.reduce((total, volume) => total + Math.max(0, volume.sizeBytes), 0);
const byStatus = (status: string) => volumes.value.filter(volume => volume.status === status);

const tiles = computed(() => {
    const backedUp = volumes.value.filter(volume => volume.backups > 0);
    const unused = byStatus("unused");
    return [
        {
            key: "all",
            label: t("allVolumes"),
            count: volumes.value.length,
            sub: formatBytes(sum(volumes.value)),
        },
        {
            key: "mounted",
            label: t("mountStatus_mounted"),
            count: byStatus("mounted").length,
            sub: formatBytes(sum(byStatus("mounted"))),
        },
        {
            key: "idle",
            label: t("mountStatus_idle"),
            count: byStatus("idle").length,
            sub: formatBytes(sum(byStatus("idle"))),
        },
        {
            key: "unused",
            label: t("mountStatus_unused"),
            count: unused.length,
            sub: formatBytes(sum(unused)),
            tone: unused.length > 0 ? "warning" as const : "" as const,
        },
        {
            key: "backedUp",
            label: t("backedUp"),
            count: backedUp.length,
            sub: t("backupsTake", [ formatBytes(backupBytes.value) ]),
        },
    ];
});

const shown = computed(() => {
    const query = search.value.trim().toLowerCase();
    return volumes.value.filter((volume) => {
        if (filter.value === "backedUp" ? volume.backups === 0 : filter.value !== "all" && volume.status !== filter.value) {
            return false;
        }
        if (query) {
            const text = [ volume.name, volume.project, ...volume.users.map(user => `${user.project} ${user.container} ${user.destination}`) ].join(" ").toLowerCase();
            return text.includes(query);
        }
        return true;
    });
});

// Create
const showCreate = ref(false);
const newName = ref("");

/** Open the create dialog */
function openCreate() {
    newName.value = "";
    showCreate.value = true;
}

/** Create the volume in the dialog */
function createVolume() {
    const name = newName.value.trim();
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(name)) {
        root.toastError(t("invalidVolumeName"));
        return;
    }
    working.value = "create";
    root.emitAgent(endpoint.value, "createVolume", name, (res: { ok: boolean; msg?: string }) => {
        working.value = "";
        root.toastRes(res);
        if (res.ok) {
            showCreate.value = false;
            load(true);
        }
    });
}

// Delete
const deleteTarget = ref<VolumeInfo | null>(null);
const deleteConfirm = ref("");

/**
 * Open the delete dialog
 * @param volume Volume
 */
function openDelete(volume: VolumeInfo) {
    deleteConfirm.value = "";
    deleteTarget.value = volume;
}

/** Delete once the name is typed */
function deleteVolume() {
    const volume = deleteTarget.value;
    if (!volume) {
        return;
    }
    if (deleteConfirm.value.trim() !== volume.name) {
        root.toastError(t("typeNameToConfirm", [ volume.name ]));
        return;
    }
    working.value = "delete";
    root.emitAgent(endpoint.value, "removeVolume", volume.name, (res: { ok: boolean; msg?: string }) => {
        working.value = "";
        root.toastRes(res);
        if (res.ok) {
            deleteTarget.value = null;
            load(true);
        }
    });
}

// Backups
const backupsOf = ref<VolumeInfo | null>(null);

/**
 * Show a volume's backups
 * @param volume Volume
 */
function openBackups(volume: VolumeInfo) {
    backupsOf.value = volume;
}

/**
 * Back up a volume now
 * @param volume Volume
 */
function backup(volume: VolumeInfo) {
    working.value = volume.name;
    root.toastSuccess(t("backingUp", [ volume.name ]));
    root.emitAgent(endpoint.value, "backupVolume", volume.name, (res: { ok: boolean; msg?: string; backup?: { sizeBytes: number } }) => {
        working.value = "";
        if (res.ok) {
            root.toastSuccess(t("backedUpVolume", [ volume.name, formatBytes(res.backup?.sizeBytes ?? 0) ]));
            load();
        } else {
            root.toastRes(res);
        }
    });
}
</script>

<style scoped lang="scss">
.volumes-page {
    max-width: 1400px;
}

.volumes-page__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-3) var(--dk-space-4);
    margin-bottom: var(--dk-space-4);
}

.volumes-page__title {
    margin: 0;
    font-size: var(--dk-font-size-xl, 1.5rem);
}

.volumes-toolbar {
    flex-wrap: wrap;
}

.volumes-toolbar__search {
    position: relative;
    flex: 0 1 280px;

    input {
        padding-left: 28px;
    }

    @media (max-width: 575.98px) {
        flex: 1 1 100%;
    }
}

.volumes-toolbar__search-icon {
    position: absolute;
    top: 50%;
    left: 10px;
    transform: translateY(-50%);
    color: var(--dk-color-placeholder);
    font-size: var(--dk-font-size-xs);
}

.volumes-toolbar__hint {
    margin-left: auto;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);

    @media (max-width: 575.98px) {
        display: none;
    }
}

.volumes-table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--dk-font-size-md);

    th,
    td {
        padding: var(--dk-space-3) var(--dk-space-4);
        border-top: 1px solid var(--dk-color-border);
        text-align: left;
        vertical-align: middle;
    }

    thead th {
        padding-top: var(--dk-space-2);
        padding-bottom: var(--dk-space-2);
        color: var(--dk-color-text-muted);
        font-size: var(--dk-font-size-xs);
        font-weight: 500;
        white-space: nowrap;
    }

    tbody tr:hover {
        background-color: var(--dk-color-hover);
    }

    .num {
        font-variant-numeric: tabular-nums;
        text-align: right;
        white-space: nowrap;
    }
}

.volumes-table__name {
    max-width: 320px;
    font-weight: normal;
}

.volumes-table__path {
    color: var(--dk-color-text-strong);
    font-size: var(--dk-font-size-sm);
    font-weight: 500;
    word-break: break-all;
}

.volumes-table__backups {
    padding: 0;
    border: 0;
    background: none;
    color: var(--dk-color-accent-text);
    font-size: var(--dk-font-size-sm);
    white-space: nowrap;

    &:hover {
        text-decoration: underline;
    }
}

.volumes-table__actions {
    width: 1%;
    text-align: right;
    white-space: nowrap;

    :deep(.btn) + :deep(.btn) {
        margin-left: var(--dk-space-1);
    }
}

.volumes-delete__name {
    padding: 1px 5px;
    border-radius: var(--dk-radius-sm);
    background: var(--dk-color-hover);
    color: var(--dk-color-text-strong);
    font-size: 0.9em;
    word-break: break-all;
    user-select: all;
}

.volumes-mono {
    font-family: var(--dk-font-mono);
}

.volume-cards {
    margin: 0;
    padding: var(--dk-space-3);
    list-style: none;
}

.volume-card {
    display: flex;
    flex-direction: column;
    gap: var(--dk-space-2);
    padding: var(--dk-space-3);
    border: 1px solid var(--dk-color-border);
    border-radius: var(--dk-radius-sm);

    & + & {
        margin-top: var(--dk-space-2);
    }
}

.volume-card__top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--dk-space-3);
    min-width: 0;
}

.volume-card__meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-3);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}
</style>
