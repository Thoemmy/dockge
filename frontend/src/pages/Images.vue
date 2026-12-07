<template>
    <div class="images-page">
        <header class="images-page__head">
            <h1 class="dk-page-title images-page__title">{{ $t("images") }}</h1>
            <HostPicker />
        </header>

        <!-- Figures that are also the filters -->
        <FilterTiles v-model="filter" :tiles="tiles" :ariaLabel="$t('filterImages')" />

        <section class="dk-panel">
            <header class="dk-panel__head images-toolbar">
                <div class="images-toolbar__search">
                    <font-awesome-icon icon="search" class="images-toolbar__search-icon" aria-hidden="true" />
                    <input v-model="search" type="search" class="form-control form-control-sm" :placeholder="$t('searchImages')" :aria-label="$t('searchImages')">
                </div>
                <span class="images-toolbar__checked">
                    <template v-if="checking">{{ $t("checkingForUpdates") }}</template>
                    <template v-else-if="checkedAt">{{ $t("updatesCheckedAgo", [ ago(checkedAt) ]) }}</template>
                    <template v-else>{{ $t("updatesNotChecked") }}</template>
                    <button v-if="!checking" type="button" class="images-toolbar__link" @click="checkUpdates">{{ $t("checkNow") }}</button>
                </span>
                <router-link v-if="scansOn" :to="{ path: '/security', query: endpoint ? { host: endpoint } : {} }" class="images-toolbar__link images-security-link">{{ $t("securityOpen") }}</router-link>
                <DkButton v-if="sigOn" id="sig-check-all" size="sm" variant="outline-neutral" icon="certificate" :loading="sigStarting" :disabled="sigBusy" @click="checkSignatures('all')">{{ sigBusy ? $t("sigProgress", [ sigRemaining ]) : $t("sigCheckAll") }}</DkButton>
                <DkButton v-if="scansOn" id="scan-all" size="sm" variant="outline-neutral" icon="shield-halved" :loading="scanStarting === 'all'" :disabled="scansBusy" @click="scan('all')">{{ scansBusy ? $t("scanProgress", [ scanRemaining ]) : $t("scanAll") }}</DkButton>
                <DkMenu :label="$t('cleanUp')" icon="broom" size="sm" align="end" variant="outline-neutral">
                    <DkMenuItem icon="trash" :disabled="danglingImages.length === 0" @click="askPrune(false)">
                        {{ $t("removeDangling") }} · {{ formatBytes(sum(danglingImages)) }}
                    </DkMenuItem>
                    <DkMenuItem icon="trash" :disabled="unusedImages.length === 0" @click="askPrune(true)">
                        {{ $t("removeAllUnused") }} · {{ formatBytes(sum(unusedImages)) }}
                    </DkMenuItem>
                </DkMenu>
            </header>

            <p v-if="loading && images.length === 0" class="dk-panel__empty">{{ $t("loading") }}</p>
            <p v-else-if="error" class="dk-panel__empty">{{ error }}</p>
            <p v-else-if="shown.length === 0" class="dk-panel__empty">{{ images.length === 0 ? $t("noImages") : $t("noMatchingImages") }}</p>
            <!-- Desktop: table -->
            <table v-else-if="!$root?.isMobile" class="images-table">
                <thead>
                    <tr>
                        <th scope="col" :aria-sort="ariaSort('name')">
                            <button type="button" class="images-table__sort" @click="sortBy('name')">{{ $t("image") }} <font-awesome-icon :icon="sortIcon('name')" aria-hidden="true" /></button>
                        </th>
                        <th scope="col" class="num" :aria-sort="ariaSort('size')">
                            <button type="button" class="images-table__sort" @click="sortBy('size')">{{ $t("size") }} <font-awesome-icon :icon="sortIcon('size')" aria-hidden="true" /></button>
                        </th>
                        <th scope="col" :aria-sort="ariaSort('created')">
                            <button type="button" class="images-table__sort" @click="sortBy('created')">{{ $t("created") }} <font-awesome-icon :icon="sortIcon('created')" aria-hidden="true" /></button>
                        </th>
                        <th v-if="scansOn" scope="col" :aria-sort="ariaSort('vulns')">
                            <button type="button" class="images-table__sort" @click="sortBy('vulns')">{{ $t("vulnerabilities") }} <font-awesome-icon :icon="sortIcon('vulns')" aria-hidden="true" /></button>
                        </th>
                        <th v-if="sigOn" scope="col">{{ $t("signature") }}</th>
                        <th scope="col">{{ $t("updColumn") }}</th>
                        <th scope="col">{{ $t("usedBy") }}</th>
                        <th scope="col"><span class="visually-hidden">{{ $t("actions") }}</span></th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="img in shown" :key="img.id">
                        <th scope="row" class="images-table__name">
                            <ImageName :image="img" :endpoint="endpoint" />
                        </th>
                        <td class="num">{{ formatBytes(img.sizeBytes) }}</td>
                        <td :title="img.createdAt ? localDateTime(img.createdAt) : ''">{{ img.createdAt ? ago(img.createdAt) : "—" }}</td>
                        <td v-if="scansOn"><ScanCell :state="stateOf(img)" :summary="scans[img.id]" :error="scanStatus?.errors[img.id]" :name="displayName(img)" @open="findings = img" /></td>
                        <td v-if="sigOn" class="images-table__sig">
                            <router-link :to="imageLink(img.id, endpoint)" class="images-table__sig-link"><SignatureBadge :signature="signatures[img.id]" :checking="sigQueued(img)" /></router-link>
                        </td>
                        <td class="images-table__update"><UpdateCell v-if="!img.dangling" :info="img.updateInfo" /><span v-else class="images-muted">–</span></td>
                        <td><ImageUsers :image="img" :endpoint="endpoint" /></td>
                        <td class="images-table__actions">
                            <UpdateMenu :image="img" :endpoint="endpoint" :name="displayName(img)" :busy="pulling !== null" @pull="pull" />
                            <DkButton
                                v-if="scansOn"
                                size="sm"
                                variant="outline-neutral"
                                icon="shield-halved"
                                class="image-scan"
                                :disabled="isQueued(img)"
                                :title="$t('scanImage')"
                                :aria-label="`${$t('scanImage')}: ${displayName(img)}`"
                                @click="scan([ img.id ])"
                            />
                            <DkButton
                                v-if="img.users.length === 0"
                                size="sm"
                                variant="outline-neutral"
                                icon="trash"
                                :disabled="busy"
                                :title="$t('removeImage')"
                                :aria-label="`${$t('removeImage')}: ${displayName(img)}`"
                                @click="removeTarget = img"
                            />
                        </td>
                    </tr>
                </tbody>
            </table>

            <!-- Phones: cards -->
            <ul v-else class="image-cards">
                <li v-for="img in shown" :key="img.id" class="image-card">
                    <div class="image-card__top">
                        <ImageName :image="img" :endpoint="endpoint" />
                        <DkButton
                            v-if="img.users.length === 0"
                            size="sm"
                            variant="outline-neutral"
                            icon="trash"
                            :disabled="busy"
                            :aria-label="`${$t('removeImage')}: ${displayName(img)}`"
                            @click="removeTarget = img"
                        />
                    </div>
                    <div class="image-card__meta">
                        <span>{{ formatBytes(img.sizeBytes) }}</span>
                        <span>{{ img.createdAt ? ago(img.createdAt) : "—" }}</span>
                    </div>
                    <div v-if="img.updateInfo" class="image-card__update">
                        <UpdateCell :info="img.updateInfo" />
                        <UpdateMenu :image="img" :endpoint="endpoint" :name="displayName(img)" :busy="pulling !== null" compact @pull="pull" />
                    </div>
                    <div v-if="sigOn" class="image-card__sig">
                        <SignatureBadge :signature="signatures[img.id]" :checking="sigQueued(img)" />
                    </div>
                    <div v-if="scansOn" class="image-card__scan">
                        <ScanCell :state="stateOf(img)" :summary="scans[img.id]" :error="scanStatus?.errors[img.id]" :name="displayName(img)" compact @open="findings = img" />
                        <button v-if="!isQueued(img)" type="button" class="images-toolbar__link image-scan" @click="scan([ img.id ])">{{ $t("scanImage") }}</button>
                    </div>
                    <ImageUsers :image="img" :endpoint="endpoint" />
                </li>
            </ul>
        </section>

        <!-- Findings of a scan -->
        <ScanDialog
            v-if="findings"
            :endpoint="endpoint"
            :image-id="findings.id"
            :name="displayName(findings)"
            :rescanning="isQueued(findings)"
            @rescan="findings && scan([ findings.id ])"
            @close="findings = null"
        />

        <!-- Remove one image -->
        <DkModal
            :model-value="!!removeTarget"
            :title="$t('removeImage')"
            :ok-title="$t('removeImage')"
            ok-variant="danger"
            keep-open-on-ok
            :busy="busy"
            @update:model-value="removeTarget = $event ? removeTarget : null"
            @ok="removeImage"
        >
            <p class="mb-2"><strong class="images-mono">{{ removeTarget ? displayName(removeTarget) : "" }}</strong></p>
            <p v-if="removeTarget && removeTarget.tags.length > 1" class="mb-2">{{ $t("removeImageTags", [ removeTarget.tags.length ]) }}</p>
            <p class="mb-0">{{ $t("removeImageMsg", [ formatBytes(removeTarget?.sizeBytes ?? 0) ]) }}</p>
        </DkModal>

        <!-- Prune -->
        <DkModal
            :model-value="pruneAll !== null"
            :title="pruneAll ? $t('removeAllUnused') : $t('removeDangling')"
            :ok-title="$t('remove')"
            ok-variant="danger"
            keep-open-on-ok
            :busy="busy"
            @update:model-value="pruneAll = $event ? pruneAll : null"
            @ok="prune"
        >
            <p>{{ $tc("pruneImagesMsg", pruneList.length, [ pruneList.length, formatBytes(sum(pruneList)) ]) }}</p>
            <ul class="prune-list">
                <li v-for="img in pruneList.slice(0, 8)" :key="img.id">
                    <span class="images-mono">{{ displayName(img) }}</span>
                    <span>{{ formatBytes(img.sizeBytes) }}</span>
                </li>
                <li v-if="pruneList.length > 8" class="prune-list__more">{{ $t("andMore", [ pruneList.length - 8 ]) }}</li>
            </ul>
            <p class="form-text mb-0">{{ pruneAll ? $t("pruneAllHint") : $t("pruneDanglingHint") }}</p>
        </DkModal>
    </div>
</template>

<script setup lang="ts">
/**
 * The images of a host: size, age, which stacks use them and whether a
 * newer one is out; removing an unused image, or all dangling or unused
 * ones at once. Pulling stays with the stacks (Update).
 */
import { computed, getCurrentInstance, onBeforeUnmount, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import DkButton from "../components/ui/DkButton.vue";
import DkMenu from "../components/ui/DkMenu.vue";
import DkMenuItem from "../components/ui/DkMenuItem.vue";
import DkModal from "../components/ui/DkModal.vue";
import HostPicker, { hostFromRoute } from "../components/HostPicker.vue";
import FilterTiles, { type FilterTile } from "../components/FilterTiles.vue";
import ImageName from "../components/images/ImageName.vue";
import ImageUsers from "../components/images/ImageUsers.vue";
import ScanCell from "../components/scans/ScanCell.vue";
import SignatureBadge from "../components/signatures/SignatureBadge.vue";
import type { ImageSignature, SignatureCheckStatus } from "../components/signatures/signatures";
import ScanDialog from "../components/scans/ScanDialog.vue";
import { scanState, severityWeight } from "../components/scans/scans";
import type { ScanStatus, ScanSummary } from "../components/scans/scans";
import { displayName, imageLink } from "../components/images/images";
import type { ImageInfo } from "../components/images/images";
import UpdateCell from "../components/images/UpdateCell.vue";
import UpdateMenu from "../components/images/UpdateMenu.vue";
import { formatBytes, localDateTime, shortDuration } from "../components/stack/stackDetails";

type Filter = "all" | "used" | "unused" | "dangling" | "update";
type SortKey = "name" | "size" | "created" | "vulns";

const { t } = useI18n();
const route = useRoute();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

const endpoint = computed(() => hostFromRoute(route.query.host));

// Data
const images = ref<ImageInfo[]>([]);
const checkedAt = ref<string | null>(null);
const loading = ref(false);
const error = ref("");
const busy = ref(false);
const checking = ref(false);
// Vulnerability scans: latest result per image ID, and the queue
const scans = ref<Record<string, ScanSummary>>({});
const scanStatus = ref<ScanStatus | null>(null);
const scanStarting = ref<"all" | string | null>(null);
/** Image whose findings are open */
const findings = ref<ImageInfo | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;

interface ListAnswer {
    ok: boolean;
    msg?: string;
    images?: ImageInfo[];
    checkedAt?: string | null;
    scans?: Record<string, ScanSummary>;
    scanStatus?: ScanStatus | null;
    signatures?: Record<string, ImageSignature>;
    signatureStatus?: SignatureCheckStatus | null;
}

/** Load the list, and again every minute, every few seconds while scans run */
function load() {
    clearTimeout(timer);
    loading.value = true;
    const key = endpoint.value;
    root.emitAgent(key, "imageList", (res: ListAnswer) => {
        if (key !== endpoint.value) {
            return;
        }
        loading.value = false;
        if (res.ok) {
            images.value = res.images ?? [];
            checkedAt.value = res.checkedAt ?? null;
            scans.value = res.scans ?? {};
            scanStatus.value = res.scanStatus ?? null;
            signatures.value = res.signatures ?? {};
            signatureStatus.value = res.signatureStatus ?? null;
            error.value = "";
        } else {
            error.value = res.msg ?? t("loadFailed");
        }
        timer = setTimeout(load, scansBusy.value || sigBusy.value ? 3000 : 60 * 1000);
    });
}

// Signature checks: latest result per image ID, and the queue
const signatures = ref<Record<string, ImageSignature>>({});
const signatureStatus = ref<SignatureCheckStatus | null>(null);
const sigStarting = ref(false);
const sigOn = computed(() => signatureStatus.value?.settings.enabled === true);
const sigRemaining = computed(() => (signatureStatus.value?.queued.length ?? 0) + (signatureStatus.value?.checking ? 1 : 0));
const sigBusy = computed(() => sigRemaining.value > 0);
const sigQueued = (image: ImageInfo) => signatureStatus.value?.checking === image.id || !!signatureStatus.value?.queued.includes(image.id);

/**
 * Queue images for a signature check
 * @param ids Image IDs, or "all"
 */
function checkSignatures(ids: string[] | "all") {
    sigStarting.value = true;
    root.emitAgent(endpoint.value, "checkSignatures", ids, (res: { ok: boolean; msg?: string; msgi18n?: boolean; queued?: number; status?: SignatureCheckStatus }) => {
        sigStarting.value = false;
        if (res.ok && res.status) {
            signatureStatus.value = res.status;
            clearTimeout(timer);
            timer = setTimeout(load, 1500);
        } else {
            root.toastRes(res);
        }
    });
}

const scansOn = computed(() => scanStatus.value?.settings.enabled === true);
const scanRemaining = computed(() => (scanStatus.value?.queued.length ?? 0) + (scanStatus.value?.scanning ? 1 : 0));
const scansBusy = computed(() => scanRemaining.value > 0);
const stateOf = (image: ImageInfo) => scanState(image.id, scanStatus.value, scans.value[image.id]);
const isQueued = (image: ImageInfo) => [ "queued", "scanning" ].includes(stateOf(image));

/**
 * Queue images for a scan
 * @param ids Image IDs, or "all"
 */
function scan(ids: string[] | "all") {
    scanStarting.value = ids === "all" ? "all" : ids[0];
    root.emitAgent(endpoint.value, "scanImages", ids, (res: { ok: boolean; msg?: string; msgi18n?: boolean; queued?: number; status?: ScanStatus }) => {
        scanStarting.value = null;
        if (res.ok && res.status) {
            scanStatus.value = res.status;
            if (ids === "all") {
                root.toastSuccess(t("scanQueuedCount", [ res.queued ?? 0 ], res.queued ?? 0));
            }
            clearTimeout(timer);
            timer = setTimeout(load, 3000);
        } else {
            root.toastRes(res);
        }
    });
}

watch(endpoint, () => {
    images.value = [];
    scans.value = {};
    scanStatus.value = null;
    signatures.value = {};
    signatureStatus.value = null;
    findings.value = null;
    error.value = "";
    load();
}, { immediate: true });
onBeforeUnmount(() => clearTimeout(timer));

/** Ask the registries now, then show the new update state */
function checkUpdates() {
    checking.value = true;
    root.emitAgent(endpoint.value, "checkImageUpdates", (res: { ok: boolean; msg?: string }) => {
        checking.value = false;
        if (!res.ok) {
            root.toastRes(res);
        }
        load();
    });
}

/** The image being pulled */
const pulling = ref<string | null>(null);

/**
 * Pull an image (a new image for its tag, or a newer version), then reload
 * @param ref repo:tag
 */
function pull(ref: string) {
    pulling.value = ref;
    root.toastSuccess(t("updPulling", [ ref ]));
    root.emitAgent(endpoint.value, "pullImage", ref, (res: { ok: boolean; msg?: string; msgi18n?: boolean }) => {
        pulling.value = null;
        root.toastRes(res.ok ? { ...res,
            msg: t("imagePulled", [ ref ]),
            msgi18n: false } : res);
        load();
    });
}

// Filters
const filter = ref<Filter>("all");
const search = ref("");
const sortKey = ref<SortKey>("created");
const sortDesc = ref(true);

const sum = (list: ImageInfo[]) => list.reduce((total, image) => total + image.sizeBytes, 0);
const usedImages = computed(() => images.value.filter(image => image.users.length > 0));
const unusedImages = computed(() => images.value.filter(image => image.users.length === 0));
const danglingImages = computed(() => unusedImages.value.filter(image => image.dangling));
const updateImages = computed(() => images.value.filter(image => image.update));

const tiles = computed<FilterTile[]>(() => [
    {
        key: "all" as Filter,
        label: t("allImages"),
        count: images.value.length,
        sub: formatBytes(sum(images.value)),
        tone: "",
    },
    {
        key: "used" as Filter,
        label: t("inUse"),
        count: usedImages.value.length,
        sub: formatBytes(sum(usedImages.value)),
        tone: "",
    },
    {
        key: "unused" as Filter,
        label: t("unused"),
        count: unusedImages.value.length,
        sub: formatBytes(sum(unusedImages.value)),
        tone: unusedImages.value.length > 0 ? "warning" : "",
    },
    {
        key: "dangling" as Filter,
        label: t("dangling"),
        count: danglingImages.value.length,
        sub: formatBytes(sum(danglingImages.value)),
        tone: "",
    },
    {
        key: "update" as Filter,
        label: t("updatesAvailable"),
        count: updateImages.value.length,
        sub: t("stackCount", [ stacksWithUpdates.value ], stacksWithUpdates.value),
        tone: updateImages.value.length > 0 ? "accent" : "",
    },
]);

const stacksWithUpdates = computed(() => new Set(updateImages.value.flatMap(image => image.users.map(user => user.project).filter(Boolean))).size);

const shown = computed(() => {
    const query = search.value.trim().toLowerCase();
    const list = images.value.filter((image) => {
        if (filter.value === "used" && image.users.length === 0) {
            return false;
        }
        if (filter.value === "unused" && image.users.length > 0) {
            return false;
        }
        if (filter.value === "dangling" && !(image.dangling && image.users.length === 0)) {
            return false;
        }
        if (filter.value === "update" && !image.update) {
            return false;
        }
        if (query) {
            const text = [ image.id, ...image.tags, ...image.users.map(user => `${user.project} ${user.container}`) ].join(" ").toLowerCase();
            return text.includes(query);
        }
        return true;
    });
    const direction = sortDesc.value ? -1 : 1;
    return list.sort((a, b) => {
        let order = 0;
        if (sortKey.value === "size") {
            order = a.sizeBytes - b.sizeBytes;
        } else if (sortKey.value === "vulns") {
            order = severityWeight(scans.value[a.id]?.counts) - severityWeight(scans.value[b.id]?.counts);
        } else if (sortKey.value === "created") {
            order = a.createdAt.localeCompare(b.createdAt);
        } else {
            // Untagged ones last
            order = (a.dangling ? 1 : 0) - (b.dangling ? 1 : 0) || displayName(a).localeCompare(displayName(b));
            return order;
        }
        return order * direction;
    });
});

/**
 * Sort by a column; again to turn the order around
 * @param key Column
 */
function sortBy(key: SortKey) {
    if (sortKey.value === key) {
        sortDesc.value = !sortDesc.value;
    } else {
        sortKey.value = key;
        sortDesc.value = key !== "name";
    }
}

const ariaSort = (key: SortKey) => sortKey.value !== key ? "none" : key === "name" ? "ascending" : sortDesc.value ? "descending" : "ascending";
const sortIcon = (key: SortKey) => sortKey.value !== key ? "sort" : key === "name" || !sortDesc.value ? "sort-up" : "sort-down";

/**
 * How long ago
 * @param iso ISO time
 * @returns e.g. "3 d ago"
 */
function ago(iso: string) {
    const ms = Date.now() - Date.parse(iso);
    if (ms < 60 * 1000) {
        return t("justNow");
    }
    const days = Math.floor(ms / 86400000);
    let text = shortDuration(ms);
    if (days >= 365) {
        text = t("unitYears", [ Math.floor(days / 365) ]);
    } else if (days >= 60) {
        text = t("unitMonths", [ Math.floor(days / 30) ]);
    } else if (days >= 1) {
        text = t("unitDays", [ days ]);
    }
    return t("timeAgo", [ text ]);
}

// Remove one
const removeTarget = ref<ImageInfo | null>(null);

/**
 * Remove an image: each of its tags, or by ID when it has none
 * @returns Promise
 */
async function removeImage() {
    const image = removeTarget.value;
    if (!image) {
        return;
    }
    busy.value = true;
    const refs = image.tags.length > 0 ? image.tags : [ image.id ];
    let last: { ok: boolean; msg?: string } = { ok: true };
    for (const ref of refs) {
        last = await new Promise(resolve => root.emitAgent(endpoint.value, "removeImage", ref, resolve));
        if (!last.ok) {
            break;
        }
    }
    busy.value = false;
    if (last.ok) {
        root.toastSuccess(t("imageRemovedFreed", [ displayName(image), formatBytes(image.sizeBytes) ]));
        removeTarget.value = null;
    } else {
        root.toastRes(last);
    }
    load();
}

// Prune
const pruneAll = ref<boolean | null>(null);
const pruneList = computed(() => (pruneAll.value ? unusedImages.value : danglingImages.value));

/**
 * Open the prune confirm
 * @param all All unused, or only dangling
 */
function askPrune(all: boolean) {
    pruneAll.value = all;
}

/** Prune and tell how much space it freed */
function prune() {
    busy.value = true;
    root.emitAgent(endpoint.value, "pruneImages", pruneAll.value === true, (res: { ok: boolean; msg?: string; freedBytes?: number }) => {
        busy.value = false;
        if (res.ok) {
            root.toastSuccess(t("imagesPruned", [ formatBytes(res.freedBytes ?? 0) ]));
            pruneAll.value = null;
        } else {
            root.toastRes(res);
        }
        load();
    });
}
</script>

<style scoped lang="scss">

.images-page__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-3) var(--dk-space-4);
    margin-bottom: var(--dk-space-4);
}

.images-page__title {
    margin: 0;
    font-size: var(--dk-font-size-xl, 1.5rem);
}

.images-toolbar {
    flex-wrap: wrap;

    @media (max-width: 575.98px) {
        .images-toolbar__search {
            flex: 1 1 100%;
        }

        .images-toolbar__checked {
            margin-left: 0;
        }

        :deep(.dk-menu) {
            margin-left: auto;
        }
    }
}

.images-toolbar__search {
    position: relative;
    flex: 0 1 280px;

    input {
        padding-left: 28px;
    }
}

.images-toolbar__search-icon {
    position: absolute;
    top: 50%;
    left: 10px;
    transform: translateY(-50%);
    color: var(--dk-color-placeholder);
    font-size: var(--dk-font-size-xs);
}

.images-toolbar__checked {
    margin-left: auto;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.images-toolbar__link {
    margin-left: var(--dk-space-2);
    padding: 0;
    border: 0;
    background: none;
    color: var(--dk-color-accent-text);

    &:hover {
        text-decoration: underline;
    }
}

.images-table {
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

    td {
        white-space: nowrap;
    }
}

.images-table__sort {
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;

    svg {
        margin-left: 2px;
        opacity: 0.6;
    }
}

.images-table__name {
    width: 40%;
    font-weight: normal;
}

.images-table__actions {
    width: 1%;
    text-align: right;
    white-space: nowrap;

    > * + * {
        margin-left: var(--dk-space-1);
    }

    .image-update-menu {
        display: inline-block;
        vertical-align: middle;
    }
}

.images-table__update {
    min-width: 7rem;
}

.images-muted {
    color: var(--dk-color-text-muted);
}

.images-mono {
    font-family: var(--dk-font-mono);
}

.image-cards {
    margin: 0;
    padding: var(--dk-space-3);
    list-style: none;
}

.image-card {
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

.image-card__top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--dk-space-3);
}

.image-card__meta {
    display: flex;
    gap: var(--dk-space-4);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.images-table__sig-link {
    text-decoration: none;

    &:hover {
        text-decoration: underline;
    }
}

.image-card__sig {
    font-size: var(--dk-font-size-xs);
}

.image-card__update {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--dk-space-2);
}

.image-card__scan {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-2) var(--dk-space-3);
}

.prune-list {
    margin: 0 0 var(--dk-space-3);
    padding: 0;
    list-style: none;
    font-size: var(--dk-font-size-sm);

    li {
        display: flex;
        justify-content: space-between;
        gap: var(--dk-space-3);
        padding: 2px 0;
    }
}

.prune-list__more {
    color: var(--dk-color-text-muted);
}
</style>
