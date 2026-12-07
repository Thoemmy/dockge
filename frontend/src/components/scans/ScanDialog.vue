<template>
    <DkModal :model-value="true" :title="$t('scanFindingsTitle', [ name ])" size="lg" dialog-class="scan-dialog" @update:model-value="!$event && emit('close')">
        <template #footer>
            <DkButton variant="secondary" @click="emit('close')">{{ $t("Close") }}</DkButton>
        </template>
        <p v-if="loading" class="scan-dialog__empty">{{ $t("loading") }}</p>
        <p v-else-if="error" class="scan-dialog__empty" role="alert">{{ error }}</p>
        <p v-else-if="!scan" class="scan-dialog__empty">{{ $t("scanNotScanned") }}</p>
        <template v-else>
            <div class="scan-dialog__summary">
                <VulnBadges :counts="scan.counts" />
                <span class="scan-dialog__meta">
                    {{ $t("scanScannedAgo", [ ago(scan.scannedAt) ]) }}
                    <template v-if="scan.trivyVersion"> · Trivy {{ scan.trivyVersion }}</template>
                    · {{ $t("scanFixableCount", [ scan.fixable ]) }}
                </span>
                <DkMenu :label="$t('sbomDownload')" icon="download" size="sm" align="end" variant="outline-neutral" class="scan-dialog__sbom">
                    <DkMenuItem v-for="f in SBOM_FORMATS" :key="f.key" :class="`sbom-${f.key}`" @click="downloadSbom(f.key)">{{ f.label }}</DkMenuItem>
                </DkMenu>
                <DkButton size="sm" variant="outline-neutral" icon="rotate" class="scan-dialog__rescan" :loading="rescanning" @click="emit('rescan')">{{ $t("scanAgain") }}</DkButton>
            </div>
            <p v-if="sbomLoading" class="scan-dialog__sbom-wait" role="status">
                <span class="spinner-border spinner-border-sm" aria-hidden="true" /> {{ $t("sbomMaking") }}
            </p>

            <PageTabs v-model="tab" :tabs="tabs" id-prefix="scan-dialog" :aria-label="$t('scanDialogSections')" class="scan-dialog__tabs" />

            <!-- Packages -->
            <div v-if="tab === 'packages'" id="scan-dialog-panel-packages" role="tabpanel" aria-labelledby="scan-dialog-tab-packages">
                <p v-if="scan.packages === 0" class="scan-dialog__empty">{{ $t("sbomNoPackages") }}</p>
                <p v-else-if="packages === null" class="scan-dialog__empty">{{ $t("loading") }}</p>
                <template v-else>
                    <div class="scan-dialog__filters">
                        <input v-model="pkgSearch" type="search" class="form-control form-control-sm scan-dialog__search" :placeholder="$t('sbomSearchImage')" :aria-label="$t('sbomSearchImage')">
                        <span class="scan-dialog__meta">{{ $tc("sbomPackageCount", pkgFiltered.length, [ pkgFiltered.length ]) }}</span>
                    </div>
                    <p v-if="pkgFiltered.length === 0" class="scan-dialog__empty">{{ $t("sbomNoMatch") }}</p>
                    <div v-else class="scan-dialog__table-wrap">
                        <table class="scan-table">
                            <thead>
                                <tr>
                                    <th scope="col">{{ $t("scanPackage") }}</th>
                                    <th scope="col">{{ $t("sbomVersion") }}</th>
                                    <th scope="col">{{ $t("sbomType") }}</th>
                                    <th scope="col">{{ $t("sbomLicenses") }}</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="p in pkgVisible" :key="`${p.type} ${p.name} ${p.version}`" class="scan-package">
                                    <td class="scan-table__mono scan-table__pkg">
                                        {{ p.name }}
                                        <span v-if="p.purl" class="scan-table__target">{{ p.purl }}</span>
                                    </td>
                                    <td class="scan-table__mono" :data-label="$t('sbomVersion')">{{ p.version || "–" }}</td>
                                    <td :data-label="$t('sbomType')">{{ p.type }}</td>
                                    <td class="scan-table__licenses" :data-label="$t('sbomLicenses')">{{ p.licenses || "–" }}</td>
                                </tr>
                            </tbody>
                        </table>
                        <button v-if="pkgFiltered.length > pkgVisible.length" type="button" class="scan-dialog__more" @click="pkgLimit += PAGE">
                            {{ $t("scanShowMore", [ pkgFiltered.length - pkgVisible.length ]) }}
                        </button>
                    </div>
                </template>
            </div>

            <div v-else id="scan-dialog-panel-vulns" role="tabpanel" aria-labelledby="scan-dialog-tab-vulns">
                <div v-if="scan.findings.length > 0" class="scan-dialog__filters">
                    <div class="scan-dialog__chips" role="group" :aria-label="$t('scanSeverityFilter')">
                        <button
                            v-for="s in presentSeverities"
                            :key="s"
                            type="button"
                            class="scan-chip"
                            :class="[ `scan-chip--${s}`, { active: severities.has(s) } ]"
                            :aria-pressed="severities.has(s)"
                            @click="toggle(s)"
                        >
                            {{ $t(`severity_${s}`) }} · {{ scan.counts[s] }}
                        </button>
                    </div>
                    <label class="form-check scan-dialog__fixable">
                        <input v-model="fixableOnly" type="checkbox" class="form-check-input">
                        <span class="form-check-label">{{ $t("scanFixableOnly") }}</span>
                    </label>
                    <input v-model="search" type="search" class="form-control form-control-sm scan-dialog__search" :placeholder="$t('scanSearch')" :aria-label="$t('scanSearch')">
                </div>

                <p v-if="scan.findings.length === 0" class="scan-dialog__empty scan-dialog__clean">
                    <font-awesome-icon icon="check-circle" aria-hidden="true" /> {{ $t("scanNoFindings") }}
                </p>
                <p v-else-if="filtered.length === 0" class="scan-dialog__empty">{{ $t("scanNoMatching") }}</p>
                <div v-else class="scan-dialog__table-wrap">
                    <table class="scan-table">
                        <thead>
                            <tr>
                                <th scope="col">{{ $t("scanSeverity") }}</th>
                                <th scope="col">{{ $t("scanVulnerability") }}</th>
                                <th scope="col">{{ $t("scanPackage") }}</th>
                                <th scope="col">{{ $t("scanInstalled") }}</th>
                                <th scope="col">{{ $t("scanFixedIn") }}</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="f in visible" :key="`${f.id} ${f.pkg} ${f.installed} ${f.target}`" class="scan-finding">
                                <td><span class="scan-sev" :class="`scan-sev--${f.severity}`">{{ $t(`severity_${f.severity}`) }}</span></td>
                                <td class="scan-table__id">
                                    <a v-if="f.url" :href="f.url" target="_blank" rel="noopener noreferrer">{{ f.id }}</a>
                                    <span v-else>{{ f.id }}</span>
                                    <span v-if="f.title" class="scan-table__title">{{ f.title }}</span>
                                </td>
                                <td class="scan-table__mono scan-table__pkg">
                                    {{ f.pkg }}
                                    <span v-if="showTarget(f)" class="scan-table__target">{{ f.target }}</span>
                                </td>
                                <td class="scan-table__mono" :data-label="$t('scanInstalled')">{{ f.installed }}</td>
                                <td class="scan-table__mono" :data-label="$t('scanFixedIn')">{{ f.fixed || "–" }}</td>
                            </tr>
                        </tbody>
                    </table>
                    <button v-if="filtered.length > visible.length" type="button" class="scan-dialog__more" @click="limit += PAGE">
                        {{ $t("scanShowMore", [ filtered.length - visible.length ]) }}
                    </button>
                </div>
            </div>
        </template>
    </DkModal>
</template>

<script setup lang="ts">
/**
 * The findings of an image's latest scan: severity, vulnerability with its
 * link, package, installed and fixed version; filter by severity, only
 * fixable ones, or search.
 */
import { computed, getCurrentInstance, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import DkModal from "../ui/DkModal.vue";
import DkButton from "../ui/DkButton.vue";
import DkMenu from "../ui/DkMenu.vue";
import DkMenuItem from "../ui/DkMenuItem.vue";
import PageTabs from "../PageTabs.vue";
import VulnBadges from "./VulnBadges.vue";
import { SEVERITIES } from "./scans";
import type { Finding, ImageScan, ImagePackage, Severity } from "./scans";
import { ago, backupTransferURL } from "../volumes/volumes";

const props = defineProps<{
    endpoint: string;
    imageId: string;
    /** Name to show */
    name: string;
    /** A new scan is running; reload when it ends */
    rescanning?: boolean;
}>();

const emit = defineEmits<{
    (e: "close"): void;
    (e: "rescan"): void;
}>();

const PAGE = 200;

const { t } = useI18n();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

const scan = ref<ImageScan | null>(null);
const loading = ref(true);
const error = ref("");
const severities = ref(new Set<Severity>());
const fixableOnly = ref(false);
const search = ref("");
const limit = ref(PAGE);

const SBOM_FORMATS = [
    {
        key: "cyclonedx",
        label: "CycloneDX (JSON)",
    },
    {
        key: "spdx",
        label: "SPDX (JSON)",
    },
];

const tab = ref("vulns");
const tabs = computed(() => [
    {
        value: "vulns",
        label: `${t("vulnerabilities")} (${scan.value?.findings.length ?? 0})`,
    },
    {
        value: "packages",
        label: `${t("sbomPackages")} (${scan.value?.packages ?? 0})`,
    },
]);

// Packages, loaded when their tab opens
const packages = ref<ImagePackage[] | null>(null);
const pkgSearch = ref("");
const pkgLimit = ref(PAGE);

/** Load the packages */
function loadPackages() {
    root.emitAgent(props.endpoint, "imagePackages", props.imageId, (res: { ok: boolean; msg?: string; packages?: ImagePackage[] }) => {
        if (res.ok) {
            packages.value = res.packages ?? [];
        } else {
            root.toastRes(res);
        }
    });
}
watch(tab, (value) => {
    if (value === "packages" && packages.value === null) {
        loadPackages();
    }
});

const pkgFiltered = computed(() => {
    const query = pkgSearch.value.trim().toLowerCase();
    const list = packages.value ?? [];
    return query ? list.filter(p => `${p.name} ${p.version} ${p.purl} ${p.licenses} ${p.type}`.toLowerCase().includes(query)) : list;
});
const pkgVisible = computed(() => pkgFiltered.value.slice(0, pkgLimit.value));
watch(pkgSearch, () => {
    pkgLimit.value = PAGE;
});

// SBOM download: Trivy makes the file, which can take a while
const sbomLoading = ref("");

/**
 * Download the image's SBOM
 * @param format cyclonedx or spdx
 */
function downloadSbom(format: string) {
    sbomLoading.value = format;
    root.emitAgent(props.endpoint, "sbomTicket", props.imageId, format, async (res: { ok: boolean; msg?: string; msgi18n?: boolean; ticket?: string }) => {
        if (!res.ok || !res.ticket) {
            sbomLoading.value = "";
            root.toastRes(res);
            return;
        }
        try {
            const response = await fetch(backupTransferURL("download", res.ticket, props.endpoint, undefined, "sbom"));
            if (!response.ok) {
                const body = await response.json().catch(() => ({}));
                throw new Error(body.msg || `HTTP ${response.status}`);
            }
            const name = /filename="([^"]+)"/.exec(response.headers.get("content-disposition") ?? "")?.[1] ?? `sbom.${format}.json`;
            const url = URL.createObjectURL(await response.blob());
            const link = document.createElement("a");
            link.href = url;
            link.download = name;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 10_000);
        } catch (e) {
            root.toastError(t("sbomFailed", [ e instanceof Error ? e.message : String(e) ]));
        } finally {
            sbomLoading.value = "";
        }
    });
}

/** Load the stored scan */
function load() {
    root.emitAgent(props.endpoint, "imageScan", props.imageId, (res: { ok: boolean; msg?: string; scan?: ImageScan | null }) => {
        loading.value = false;
        if (res.ok) {
            scan.value = res.scan ?? null;
            error.value = "";
            if (tab.value === "packages") {
                packages.value = null;
                loadPackages();
            }
        } else {
            error.value = res.msg ? t(res.msg) : t("loadFailed");
        }
    });
}
load();
watch(() => props.rescanning, (now, before) => {
    if (before && !now) {
        load();
    }
});

const presentSeverities = computed(() => SEVERITIES.filter(s => (scan.value?.counts[s] ?? 0) > 0));

/**
 * Show only these severities; none picked shows all
 * @param s Severity
 */
function toggle(s: Severity) {
    const next = new Set(severities.value);
    if (next.has(s)) {
        next.delete(s);
    } else {
        next.add(s);
    }
    severities.value = next;
    limit.value = PAGE;
}

const filtered = computed(() => {
    const query = search.value.trim().toLowerCase();
    return (scan.value?.findings ?? []).filter((f) => {
        if (severities.value.size > 0 && !severities.value.has(f.severity)) {
            return false;
        }
        if (fixableOnly.value && !f.fixed) {
            return false;
        }
        if (query) {
            return `${f.id} ${f.pkg} ${f.title} ${f.target}`.toLowerCase().includes(query);
        }
        return true;
    });
});
watch([ fixableOnly, search ], () => {
    limit.value = PAGE;
});
const visible = computed(() => filtered.value.slice(0, limit.value));

/**
 * Whether to show where a finding is: for language packages (a file in the
 * image), not for the image's OS packages, which all share one target
 * @param f Finding
 * @returns Whether to show it
 */
const showTarget = (f: Finding) => !!f.target && !f.target.startsWith(scan.value?.ref ?? "\0");
</script>

<style scoped lang="scss">
.scan-dialog__empty {
    margin: 0;
    padding: var(--dk-space-3) 0;
    color: var(--dk-color-text-muted);
}

.scan-dialog__clean {
    color: var(--dk-color-status-active);
}

.scan-dialog__summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-2) var(--dk-space-3);
    margin-bottom: var(--dk-space-3);
}

.scan-dialog__meta {
    flex: 1 1 auto;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.scan-dialog__sbom-wait {
    display: flex;
    align-items: center;
    gap: var(--dk-space-2);
    margin: 0 0 var(--dk-space-3);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
}

.scan-dialog__tabs {
    margin-bottom: var(--dk-space-3);
}

.scan-table__licenses {
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.scan-dialog__filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-2) var(--dk-space-3);
    margin-bottom: var(--dk-space-3);
}

.scan-dialog__chips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--dk-space-1);
}

.scan-chip {
    padding: 2px 8px;
    border: 1px solid var(--dk-color-border);
    border-radius: 999px;
    background: transparent;
    color: var(--dk-color-text);
    font-size: var(--dk-font-size-xs);

    &.active {
        border-color: var(--dk-color-accent);
        background: color-mix(in srgb, var(--dk-color-accent) 15%, transparent);
        color: var(--dk-color-text-strong);
    }
}

.scan-dialog__fixable {
    margin: 0;
    font-size: var(--dk-font-size-sm);
}

.scan-dialog__search {
    flex: 1 1 12rem;
    max-width: 18rem;
}

.scan-dialog__table-wrap {
    max-height: 55vh;
    overflow: auto;
    border: 1px solid var(--dk-color-border);
    border-radius: var(--dk-radius-sm);
}

.scan-table {
    width: 100%;
    font-size: var(--dk-font-size-sm);
    border-collapse: collapse;

    th {
        position: sticky;
        top: 0;
        z-index: 1;
        padding: var(--dk-space-2);
        background: var(--dk-color-surface);
        color: var(--dk-color-text-muted);
        font-size: var(--dk-font-size-xs);
        font-weight: 600;
        text-align: left;
        white-space: nowrap;
    }

    td {
        padding: var(--dk-space-2);
        border-top: 1px solid var(--dk-color-border);
        vertical-align: top;
    }
}

.scan-table__id {
    min-width: 10rem;

    a {
        font-weight: 600;
        white-space: nowrap;
    }
}

.scan-table__title,
.scan-table__target {
    display: block;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
    overflow-wrap: anywhere;
}

.scan-table__target {
    font-family: inherit;
}

.scan-table__mono {
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-xs);
    overflow-wrap: anywhere;
}

.scan-sev {
    font-size: var(--dk-font-size-xs);
    font-weight: 600;
    white-space: nowrap;

    &--critical { color: var(--dk-color-status-exited); }
    &--high { color: #e8590c; }
    &--medium { color: var(--dk-color-status-warning); }
    &--low,
    &--unknown { color: var(--dk-color-text-muted); }
}

// Phones: one block per finding
@media (max-width: 767.98px) {
    .scan-dialog__table-wrap {
        max-height: none;
    }

    .scan-table {
        thead {
            display: none;
        }

        tr {
            display: grid;
            grid-template-columns: auto 1fr;
            gap: 2px var(--dk-space-2);
            padding: var(--dk-space-2) var(--dk-space-3);

            & + tr {
                border-top: 1px solid var(--dk-color-border);
            }
        }

        td {
            padding: 0;
            border: 0;
        }

        td:nth-child(n + 3) {
            grid-column: 1 / -1;
        }

        td[data-label]::before {
            content: attr(data-label) ": ";
            color: var(--dk-color-text-muted);
            font-family: var(--dk-font-sans, inherit);
        }
    }

    .scan-table__id {
        min-width: 0;
    }
}

.scan-dialog__more {
    display: block;
    width: 100%;
    padding: var(--dk-space-2);
    border: 0;
    border-top: 1px solid var(--dk-color-border);
    background: transparent;
    color: var(--dk-color-accent-text);
    font-size: var(--dk-font-size-sm);
}
</style>
