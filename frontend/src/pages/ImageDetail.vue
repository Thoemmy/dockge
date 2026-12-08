<template>
    <div class="image-page">
        <router-link v-if="$root.isMobile" :to="listLink" class="image-page__back">
            <font-awesome-icon icon="arrow-left" aria-hidden="true" /> {{ $t("images") }}
        </router-link>

        <header class="image-page__head">
            <div class="image-page__title-wrap">
                <h1 class="image-page__title">{{ title }}</h1>
                <div v-if="image" class="image-page__badges">
                    <span class="image-page__badge" :class="{ 'image-page__badge--on': running > 0 }">
                        {{ image.users.length === 0 ? $t("imageUnused") : $tc("imageContainerCount", image.users.length, [ image.users.length ]) }}
                    </span>
                    <span v-if="platform" class="image-page__badge">{{ platform }}</span>
                    <UpdateCell v-if="image.updateInfo && (image.update || image.updateInfo.newerMajor)" :info="image.updateInfo" compact class="image-page__update" />
                    <VulnBadges v-if="scan" :counts="scan.counts" compact />
                    <SignatureBadge v-if="sigOn && (signature || sigChecking)" :signature="signature" :checking="sigChecking" class="image-page__sig" />
                </div>
            </div>
            <div v-if="image && scansOn" class="image-page__actions">
                <DkButton id="image-scan" size="sm" variant="outline-neutral" icon="shield-halved" :loading="scanning" :disabled="scanning" @click="scanNow">
                    {{ scanning ? $t("scanScanning") : scan ? $t("scanAgain") : $t("scanImage") }}
                </DkButton>
            </div>
        </header>

        <p v-if="error" class="dk-panel dk-panel__empty">{{ error }}</p>
        <p v-else-if="!image" class="dk-panel dk-panel__empty">{{ $t("loading") }}</p>
        <template v-else>
            <PageTabs v-model="tab" :tabs="tabs" id-prefix="image" :aria-label="$t('imageSections')" />

            <!-- Overview -->
            <div v-if="tab === 'overview'" id="image-panel-overview" role="tabpanel" aria-labelledby="image-tab-overview" class="image-overview">
                <section class="dk-panel" aria-labelledby="image-facts-title">
                    <header class="dk-panel__head">
                        <h2 id="image-facts-title" class="dk-panel__title">{{ $t("details") }}</h2>
                    </header>
                    <dl class="image-facts">
                        <div class="image-facts__wide">
                            <dt>{{ $t("imageId") }}</dt>
                            <dd class="image-page__mono image-facts__id">
                                <code class="image-page__code">{{ image.id }}</code>
                                <button type="button" class="image-facts__copy" :title="$t('copy')" :aria-label="$t('copy')" @click="copy(image.id)"><font-awesome-icon icon="copy" aria-hidden="true" /></button>
                            </dd>
                        </div>
                        <div>
                            <dt>{{ $t("imageSize") }}</dt>
                            <dd>{{ formatBytes(image.sizeBytes) }}</dd>
                        </div>
                        <div>
                            <dt>{{ $t("created") }}</dt>
                            <dd v-if="image.createdAt" :title="localDateTime(image.createdAt)">{{ $t("timeAgo", [ shortDuration(Date.now() - new Date(image.createdAt).getTime()) ]) }}</dd>
                            <dd v-else :title="$t('createdUnknown')">–</dd>
                        </div>
                        <div>
                            <dt>{{ $t("imagePlatform") }}</dt>
                            <dd>{{ platform || "–" }}</dd>
                        </div>
                        <div>
                            <dt>{{ $t("imageLayers") }}</dt>
                            <dd>{{ image.layerCount }}</dd>
                        </div>
                        <div v-if="image.tags.length > 0" class="image-facts__wide">
                            <dt>{{ $t("imageTags") }}</dt>
                            <dd class="image-facts__list">
                                <code v-for="tag in image.tags" :key="tag" class="image-page__code">{{ tag }}</code>
                            </dd>
                        </div>
                        <div v-if="image.digests.length > 0" class="image-facts__wide">
                            <dt>{{ $t("imageDigests") }}</dt>
                            <dd class="image-facts__list">
                                <code v-for="d in image.digests" :key="d" class="image-page__code image-page__code--small">{{ d }}</code>
                            </dd>
                        </div>
                        <div v-if="image.author" class="image-facts__wide">
                            <dt>{{ $t("imageAuthor") }}</dt>
                            <dd>{{ image.author }}</dd>
                        </div>
                    </dl>
                </section>

                <section class="dk-panel" aria-labelledby="image-users-title">
                    <header class="dk-panel__head">
                        <h2 id="image-users-title" class="dk-panel__title">{{ $t("imageUsedBy") }} <span class="dk-panel__count">{{ image.users.length }}</span></h2>
                    </header>
                    <p v-if="image.users.length === 0" class="dk-panel__empty">{{ $t("imageNoContainers") }}</p>
                    <ul v-else class="image-users">
                        <li v-for="u in image.users" :key="u.container">
                            <span class="image-page__state" :class="{ 'image-page__state--on': u.running }">{{ u.container }}</span>
                            <router-link v-if="u.project" :to="stackLink(u.project, endpoint)" class="image-page__link image-users__stack">
                                <font-awesome-icon icon="layer-group" aria-hidden="true" /> {{ u.project }}
                            </router-link>
                        </li>
                    </ul>
                </section>

                <section v-if="sigOn" class="dk-panel image-overview__wide image-sig" aria-labelledby="image-sig-title">
                    <header class="dk-panel__head">
                        <h2 id="image-sig-title" class="dk-panel__title">{{ $t("signature") }}</h2>
                        <DkButton id="image-sig-check" size="sm" variant="outline-neutral" icon="certificate" :loading="sigChecking" :disabled="sigChecking" class="image-sig__check" @click="checkSignature">
                            {{ signature ? $t("sigCheckAgain") : $t("sigCheckNow") }}
                        </DkButton>
                    </header>
                    <p v-if="!signature && !sigChecking" class="dk-panel__empty">{{ $t("sigNotCheckedYet") }}</p>
                    <dl v-else-if="signature" class="image-facts">
                        <div class="image-facts__wide">
                            <dt>{{ $t("sigState") }}</dt>
                            <dd class="image-sig__state">
                                <SignatureBadge :signature="signature" :checking="sigChecking" raw />
                                <span class="image-sig__explain">{{ sigExplain }}</span>
                            </dd>
                        </div>
                        <div v-if="signature.signer" class="image-facts__wide">
                            <dt>{{ $t("sigSigner") }}</dt>
                            <dd class="image-page__mono image-sig__signer">{{ signature.signer === "key" ? $t("sigSignerKey") : signature.signer }}</dd>
                        </div>
                        <div v-if="signature.issuer">
                            <dt>{{ $t("sigRuleIssuer") }}</dt>
                            <dd class="image-page__mono">{{ signature.issuer }}</dd>
                        </div>
                        <div>
                            <dt>{{ $t("sigRule") }}</dt>
                            <dd>
                                <code v-if="signature.rule" class="image-page__code">{{ signature.rule }}</code>
                                <template v-else>{{ $t("sigRuleNone") }}</template>
                                <router-link :to="sigSettingsLink" class="image-page__link image-sig__rules">{{ $t("sigManageRules") }}</router-link>
                            </dd>
                        </div>
                        <div v-if="signature.format">
                            <dt>{{ $t("sigFormat") }}</dt>
                            <dd>{{ $t(`sigFormat_${signature.format}`) }}</dd>
                        </div>
                        <div v-if="signature.message" class="image-facts__wide">
                            <dt>{{ signature.status === "error" ? $t("sigError") : $t("sigReason") }}</dt>
                            <dd class="image-sig__message">{{ signature.message }}</dd>
                        </div>
                        <div v-if="signature.digest" class="image-facts__wide">
                            <dt>{{ $t("sigDigest") }}</dt>
                            <dd><code class="image-page__code image-page__code--small">{{ signature.digest }}</code></dd>
                        </div>
                        <div>
                            <dt>{{ $t("sigCheckedAt") }}</dt>
                            <dd :title="localDateTime(signature.checkedAt)">{{ $t("timeAgo", [ shortDuration(Date.now() - new Date(signature.checkedAt).getTime()) ]) }}</dd>
                        </div>
                        <template v-if="prov">
                            <div class="image-facts__wide image-prov">
                                <dt>{{ $t("provTitle") }}</dt>
                                <dd class="image-sig__state">
                                    <span class="image-prov__state" :class="`image-prov__state--${prov.status}`">
                                        <font-awesome-icon :icon="PROV_ICON[prov.status]" aria-hidden="true" /> {{ $t(`provStatus_${prov.status}`) }}
                                    </span>
                                    <span class="image-sig__explain">{{ $t(`provExplain_${prov.status}`) }}</span>
                                </dd>
                            </div>
                            <div v-if="prov.repository" class="image-facts__wide">
                                <dt>{{ $t("provBuiltFrom") }}</dt>
                                <dd class="image-page__mono image-prov__repo">
                                    <a v-if="safeUrl(prov.repository)" :href="prov.repository" target="_blank" rel="noopener noreferrer" class="image-page__link">{{ prov.repository }}</a>
                                    <template v-else>{{ prov.repository }}</template>
                                    <template v-if="prov.workflow"> · {{ prov.workflow }}</template>
                                </dd>
                            </div>
                            <div v-if="prov.ref">
                                <dt>{{ $t("provRef") }}</dt>
                                <dd class="image-page__mono">{{ prov.ref }}</dd>
                            </div>
                            <div v-if="prov.commit">
                                <dt>{{ $t("provCommit") }}</dt>
                                <dd class="image-page__mono image-prov__commit">
                                    <a v-if="commitUrl(prov.repository, prov.commit)" :href="commitUrl(prov.repository, prov.commit)" target="_blank" rel="noopener noreferrer" class="image-page__link">{{ prov.commit.slice(0, 12) }}</a>
                                    <template v-else>{{ prov.commit.slice(0, 12) }}</template>
                                </dd>
                            </div>
                            <div v-if="safeUrl(prov.runUrl)">
                                <dt>{{ $t("provRun") }}</dt>
                                <dd><a :href="prov.runUrl" target="_blank" rel="noopener noreferrer" class="image-page__link image-prov__run">{{ $t("provRunOpen") }}</a></dd>
                            </div>
                            <div v-if="prov.message" class="image-facts__wide">
                                <dt>{{ prov.status === "error" ? $t("sigError") : $t("sigReason") }}</dt>
                                <dd class="image-sig__message">{{ prov.message }}</dd>
                            </div>
                        </template>
                    </dl>
                </section>

                <section class="dk-panel image-overview__wide" aria-labelledby="image-config-title">
                    <header class="dk-panel__head">
                        <h2 id="image-config-title" class="dk-panel__title">{{ $t("imageConfig") }}</h2>
                    </header>
                    <dl class="image-facts">
                        <div class="image-facts__wide">
                            <dt>{{ $t("imageCommand") }}</dt>
                            <dd><code class="image-page__code">{{ command || "–" }}</code></dd>
                        </div>
                        <div>
                            <dt>{{ $t("imageWorkingDir") }}</dt>
                            <dd class="image-page__mono">{{ image.workingDir || "/" }}</dd>
                        </div>
                        <div>
                            <dt>{{ $t("imageUser") }}</dt>
                            <dd class="image-page__mono">{{ image.user || "root" }}</dd>
                        </div>
                        <div>
                            <dt>{{ $t("imagePorts") }}</dt>
                            <dd class="image-facts__list">
                                <code v-for="port in image.ports" :key="port" class="image-page__code">{{ port }}</code>
                                <template v-if="image.ports.length === 0">–</template>
                            </dd>
                        </div>
                        <div>
                            <dt>{{ $t("volumes") }}</dt>
                            <dd class="image-facts__list">
                                <code v-for="v in image.volumes" :key="v" class="image-page__code">{{ v }}</code>
                                <template v-if="image.volumes.length === 0">–</template>
                            </dd>
                        </div>
                        <div v-if="image.env.length > 0" class="image-facts__wide">
                            <dt>{{ $t("imageEnv") }}</dt>
                            <dd>
                                <ul class="image-kv">
                                    <li v-for="e in image.env" :key="e"><span class="image-kv__key">{{ e.split("=")[0] }}</span>=<span class="image-kv__value">{{ e.slice(e.indexOf("=") + 1) }}</span></li>
                                </ul>
                            </dd>
                        </div>
                        <div v-if="labels.length > 0" class="image-facts__wide">
                            <dt>{{ $t("imageLabels") }}</dt>
                            <dd>
                                <ul class="image-kv">
                                    <li v-for="[ k, v ] in shownLabels" :key="k"><span class="image-kv__key">{{ k }}</span>=<span class="image-kv__value">{{ v }}</span></li>
                                </ul>
                                <button v-if="labels.length > shownLabels.length" type="button" class="image-page__more" @click="allLabels = true">{{ $t("scanShowMore", [ labels.length - shownLabels.length ]) }}</button>
                            </dd>
                        </div>
                    </dl>
                </section>
            </div>

            <!-- Layers -->
            <section v-else-if="tab === 'layers'" id="image-panel-layers" role="tabpanel" aria-labelledby="image-tab-layers" class="dk-panel">
                <header class="dk-panel__head image-layers__head">
                    <h2 class="dk-panel__title">{{ $t("imageLayers") }} <span class="dk-panel__count">{{ shownLayers.length }}</span></h2>
                    <label class="form-check image-layers__toggle">
                        <input v-model="filesOnly" type="checkbox" class="form-check-input">
                        <span class="form-check-label">{{ $t("imageLayersWithFiles") }}</span>
                    </label>
                </header>
                <p v-if="image.layers.length > 0" class="image-layers__hint">
                    <font-awesome-icon icon="info-circle" aria-hidden="true" /> {{ $t("imageLayersSizeHint") }}
                </p>
                <p v-if="image.layers.length === 0" class="dk-panel__empty">{{ $t("imageNoHistory") }}</p>
                <ol v-else class="image-layers">
                    <li
                        v-for="layer in shownLayers"
                        :key="layer.index"
                        :data-layer="layer.index"
                        :tabindex="highlight === layer.index ? -1 : undefined"
                        class="image-layer"
                        :class="{ 'image-layer--empty': layer.sizeBytes === 0, 'image-layer--highlight': highlight === layer.index }"
                    >
                        <span class="image-layer__index">{{ layer.index }}</span>
                        <div class="image-layer__main">
                            <code class="image-layer__step" :class="{ 'image-layer__step--open': openLayers.has(layer.index) }" @click="toggleLayer(layer.index)">{{ layer.createdBy || $t("imageLayerUnknown") }}</code>
                            <span class="image-layer__meta">
                                <template v-if="layer.createdAt">{{ $t("timeAgo", [ shortDuration(Date.now() - new Date(layer.createdAt).getTime()) ]) }}</template>
                                <template v-if="layer.comment"> · {{ layer.comment }}</template>
                            </span>
                            <button v-if="layer.diffId && layerFindings.get(layer.diffId)" type="button" class="image-layer__vulns" @click="showLayerFindings(layer.diffId)">
                                <VulnBadges :counts="layerFindings.get(layer.diffId)!.counts" compact />
                                <span>{{ $tc("imageLayerFindings", layerFindings.get(layer.diffId)!.total, [ layerFindings.get(layer.diffId)!.total ]) }}</span>
                                <span class="image-layer__sources">{{ layerFindings.get(layer.diffId)!.sources.join(", ") }}</span>
                            </button>
                        </div>
                        <div class="image-layer__size">
                            <span>{{ layer.sizeBytes > 0 ? formatBytes(layer.sizeBytes) : "0 B" }}</span>
                            <span class="image-layer__bar" aria-hidden="true"><span :style="{ width: `${barWidth(layer.sizeBytes)}%` }" /></span>
                        </div>
                    </li>
                </ol>
            </section>

            <!-- Vulnerabilities and packages need a scan -->
            <section v-else-if="!scan" :id="`image-panel-${tab}`" role="tabpanel" :aria-labelledby="`image-tab-${tab}`" class="dk-panel image-noscan">
                <font-awesome-icon icon="shield-halved" class="image-noscan__icon" aria-hidden="true" />
                <template v-if="!scansOn">
                    <p>{{ $t("imageScansOff") }}</p>
                    <router-link :to="settingsLink" class="btn btn-sm btn-primary">{{ $t("securityTurnOn") }}</router-link>
                </template>
                <template v-else-if="scanning">
                    <p>{{ $t("scanScanning") }}</p>
                </template>
                <template v-else>
                    <p>{{ scanError ? $t("imageScanFailed", [ scanError ]) : $t("scanNotScanned") }}</p>
                    <DkButton size="sm" variant="primary" icon="shield-halved" @click="scanNow">{{ $t("imageScanNow") }}</DkButton>
                </template>
            </section>

            <section v-else-if="tab === 'vulns'" id="image-panel-vulns" role="tabpanel" aria-labelledby="image-tab-vulns" class="dk-panel image-scan">
                <div class="image-scan__summary">
                    <VulnBadges :counts="fullScan?.counts ?? scan.counts" />
                    <span class="image-scan__meta">
                        {{ $t("scanScannedAgo", [ ago(scan.scannedAt) ]) }}
                        <template v-if="fullScan?.trivyVersion"> · Trivy {{ fullScan.trivyVersion }}</template>
                        · {{ $t("scanFixableCount", [ scan.fixable ]) }}
                    </span>
                    <router-link :to="{ path: '/security', query: endpoint ? { host: endpoint } : {} }" class="image-page__link image-scan__link">{{ $t("securityOpen") }}</router-link>
                </div>
                <p v-if="!fullScan" class="dk-panel__empty">{{ $t("loading") }}</p>
                <ScanFindings v-else v-model:layer="layerFilter" :scan="fullScan" :layers="numberedLayers" fill @open-layer="openLayer" />
            </section>

            <section v-else id="image-panel-packages" role="tabpanel" aria-labelledby="image-tab-packages" class="dk-panel image-scan">
                <div class="image-scan__summary">
                    <span class="image-scan__meta">{{ $t("imageSbomHint") }}</span>
                    <SbomMenu :endpoint="endpoint" :image-id="image.id" />
                </div>
                <p v-if="!fullScan" class="dk-panel__empty">{{ $t("loading") }}</p>
                <ScanPackages v-else :endpoint="endpoint" :image-id="image.id" :count="fullScan.packages" :scanned-at="fullScan.scannedAt" fill />
            </section>
        </template>
    </div>
</template>

<script setup lang="ts">
/**
 * One image: details, configuration and the containers using it; its
 * layers (docker image history); and, once scanned, its vulnerabilities and
 * packages with the SBOM download.
 */
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import DkButton from "../components/ui/DkButton.vue";
import PageTabs from "../components/PageTabs.vue";
import { hostFromRoute } from "../components/HostPicker.vue";
import VulnBadges from "../components/scans/VulnBadges.vue";
import SignatureBadge from "../components/signatures/SignatureBadge.vue";
import UpdateCell from "../components/images/UpdateCell.vue";
import type { ImageSignature, SignatureCheckStatus } from "../components/signatures/signatures";
import { commitUrl, safeUrl, signatureKey } from "../components/signatures/signatures";
import ScanFindings from "../components/scans/ScanFindings.vue";
import ScanPackages from "../components/scans/ScanPackages.vue";
import SbomMenu from "../components/scans/SbomMenu.vue";
import { SEVERITIES, findingSource } from "../components/scans/scans";
import type { ImageScan, ScanCounts, ScanStatus, ScanSummary } from "../components/scans/scans";
import { shortId } from "../components/images/images";
import type { ImageDetails } from "../components/images/images";
import { ago, stackLink } from "../components/volumes/volumes";
import { formatBytes, localDateTime, shortDuration } from "../components/stack/stackDetails";

type Tab = "overview" | "layers" | "vulns" | "packages";
const TABS: Tab[] = [ "overview", "layers", "vulns", "packages" ];

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

const endpoint = computed(() => hostFromRoute(route.query.host));
const id = computed(() => String(route.params.id ?? ""));
const listLink = computed(() => ({ path: "/images",
    query: endpoint.value ? { host: endpoint.value } : {} }));
const settingsLink = computed(() => ({ path: "/settings/scans",
    query: endpoint.value ? { host: endpoint.value } : {} }));

const image = ref<ImageDetails | null>(null);
const scan = ref<ScanSummary | null>(null);
const signature = ref<ImageSignature | null>(null);
const sigStatus = ref<SignatureCheckStatus | null>(null);
const fullScan = ref<ImageScan | null>(null);
const status = ref<ScanStatus | null>(null);
const error = ref("");
let timer: ReturnType<typeof setTimeout> | undefined;

const scansOn = computed(() => status.value?.settings.enabled === true);
const scanning = computed(() => !!image.value && (status.value?.scanning === image.value.id || !!status.value?.queued.includes(image.value.id)));
const sigOn = computed(() => sigStatus.value?.settings.enabled === true);
const sigChecking = computed(() => !!image.value && (sigStatus.value?.checking === image.value.id || !!sigStatus.value?.queued.includes(image.value.id)));
const sigSettingsLink = computed(() => ({ path: "/settings/signatures",
    query: endpoint.value ? { host: endpoint.value } : {} }));
const scanError = computed(() => image.value ? status.value?.errors[image.value.id] ?? "" : "");

/** Load the image; again every few seconds while it is scanned */
function load() {
    clearTimeout(timer);
    const key = `${endpoint.value} ${id.value}`;
    root.emitAgent(endpoint.value, "imageDetails", id.value, (res: { ok: boolean; msg?: string; image?: ImageDetails; scan?: ScanSummary | null; scanStatus?: ScanStatus | null; signature?: ImageSignature | null; signatureStatus?: SignatureCheckStatus | null }) => {
        if (key !== `${endpoint.value} ${id.value}`) {
            return;
        }
        if (!res.ok || !res.image) {
            error.value = res.msg === "imageNotFound" ? t("imageNotFound") : res.msg ?? t("loadFailed");
            return;
        }
        error.value = "";
        const scannedBefore = scan.value?.scannedAt;
        image.value = res.image;
        scan.value = res.scan ?? null;
        status.value = res.scanStatus ?? null;
        signature.value = res.signature ?? null;
        sigStatus.value = res.signatureStatus ?? null;
        if (scan.value && (scan.value.scannedAt !== scannedBefore || !fullScan.value)) {
            loadScan();
        }
        if (!scan.value) {
            fullScan.value = null;
        }
        if (scanning.value || sigChecking.value) {
            timer = setTimeout(load, 3000);
        }
    });
}

/** Load the findings of the stored scan */
function loadScan() {
    root.emitAgent(endpoint.value, "imageScan", image.value?.id, (res: { ok: boolean; scan?: ImageScan | null }) => {
        if (res.ok) {
            fullScan.value = res.scan ?? null;
        }
    });
}

watch([ endpoint, id ], () => {
    image.value = null;
    scan.value = null;
    fullScan.value = null;
    error.value = "";
    load();
}, { immediate: true });
onBeforeUnmount(() => clearTimeout(timer));

/** Queue this image for a scan */
function scanNow() {
    if (!image.value) {
        return;
    }
    root.emitAgent(endpoint.value, "scanImages", [ image.value.id ], (res: { ok: boolean; msg?: string; msgi18n?: boolean; status?: ScanStatus }) => {
        if (res.ok && res.status) {
            status.value = res.status;
            timer = setTimeout(load, 1500);
        } else {
            root.toastRes(res);
        }
    });
}

/** Check this image's signature now */
function checkSignature() {
    if (!image.value) {
        return;
    }
    root.emitAgent(endpoint.value, "checkSignatures", [ image.value.id ], (res: { ok: boolean; msg?: string; msgi18n?: boolean; status?: SignatureCheckStatus }) => {
        if (res.ok && res.status) {
            sigStatus.value = res.status;
            clearTimeout(timer);
            timer = setTimeout(load, 1000);
        } else {
            root.toastRes(res);
        }
    });
}

/** What the signature state means for this image, in a sentence */
/** Build provenance from the signature check */
const prov = computed(() => signature.value?.provenance ?? null);
const PROV_ICON = {
    verified: "check-circle",
    present: "circle-info",
    unchecked: "circle-info",
    invalid: "times-circle",
    error: "triangle-exclamation",
};

const sigExplain = computed(() => {
    const sig = signature.value;
    if (!sig) {
        return "";
    }
    switch (sig.status) {
        case "verified": return t("sigExplain_verified");
        case "signed": return t("sigExplain_signed");
        case "invalid": return t("sigExplain_invalid");
        case "unsigned":
            if (signatureKey(sig) === "attested") {
                return t("sigExplain_attested");
            }
            return sig.rule ? t("sigExplain_rule") : t("sigExplain_unsigned");
        case "local": return t("sigExplain_local");
        default: return t("sigExplain_error");
    }
});

// Header
const title = computed(() => image.value?.tags[0] ?? (image.value ? shortId(image.value.id) : shortId(id.value)));
const platform = computed(() => image.value ? [ image.value.os, image.value.architecture, image.value.variant ].filter(Boolean).join("/") : "");
const running = computed(() => image.value?.users.filter(u => u.running).length ?? 0);
const command = computed(() => image.value ? [ ...image.value.entrypoint, ...image.value.cmd ].join(" ") : "");

// Tabs
const tab = ref<Tab>(TABS.includes(route.query.tab as Tab) ? route.query.tab as Tab : "overview");
const tabs = computed(() => [
    {
        value: "overview",
        label: t("securityOverview"),
    },
    {
        value: "layers",
        label: `${t("imageLayers")} (${image.value?.layers.length ?? 0})`,
    },
    {
        value: "vulns",
        label: scan.value ? `${t("vulnerabilities")} (${fullScan.value?.findings.length ?? "…"})` : t("vulnerabilities"),
    },
    {
        value: "packages",
        label: fullScan.value ? `${t("sbomPackages")} (${fullScan.value.packages})` : t("sbomPackages"),
    },
]);
watch(tab, (value) => {
    router.replace({ query: { ...route.query,
        tab: value === "overview" ? undefined : value } });
});

// Labels: the first ten, then all
const allLabels = ref(false);
const labels = computed(() => Object.entries(image.value?.labels ?? {}).sort(([ a ], [ b ]) => a.localeCompare(b)));
const shownLabels = computed(() => allLabels.value ? labels.value : labels.value.slice(0, 10));

// Layers
const filesOnly = ref(false);
const openLayers = ref(new Set<number>());
const numberedLayers = computed(() => (image.value?.layers ?? []).map((layer, i) => ({ ...layer,
    index: i + 1 })));
const shownLayers = computed(() => filesOnly.value ? numberedLayers.value.filter(l => l.sizeBytes > 0) : numberedLayers.value);
const biggest = computed(() => Math.max(1, ...numberedLayers.value.map(l => l.sizeBytes)));
const barWidth = (size: number) => size > 0 ? Math.max(2, Math.round(size / biggest.value * 100)) : 0;

// Findings per layer, and going between a layer and its findings
const layerFilter = ref("");
const highlight = ref(0);
const layerFindings = computed(() => {
    const byLayer = new Map<string, { counts: ScanCounts; total: number; sources: string[] }>();
    for (const f of fullScan.value?.findings ?? []) {
        if (!f.layer) {
            continue;
        }
        const entry = byLayer.get(f.layer) ?? { counts: Object.fromEntries(SEVERITIES.map(s => [ s, 0 ])) as ScanCounts,
            total: 0,
            sources: [] };
        entry.counts[f.severity]++;
        entry.total++;
        const label = findingSource(f, fullScan.value?.ref ?? "").label;
        if (!entry.sources.includes(label)) {
            entry.sources.push(label);
        }
        byLayer.set(f.layer, entry);
    }
    return byLayer;
});

/**
 * Show the findings of one layer
 * @param diffId Layer DiffID
 */
function showLayerFindings(diffId: string) {
    layerFilter.value = diffId;
    tab.value = "vulns";
}

/**
 * Show one build step on the Layers tab
 * @param index Step number
 */
async function openLayer(index: number) {
    filesOnly.value = false;
    tab.value = "layers";
    highlight.value = index;
    await nextTick();
    const el = document.querySelector<HTMLElement>(`[data-layer="${index}"]`);
    el?.scrollIntoView({ block: "center" });
    el?.focus({ preventScroll: true });
}

/**
 * Show a long step whole, or cut again
 * @param index Layer number
 */
function toggleLayer(index: number) {
    const next = new Set(openLayers.value);
    if (next.has(index)) {
        next.delete(index);
    } else {
        next.add(index);
    }
    openLayers.value = next;
}

/**
 * Copy text to the clipboard
 * @param text Text
 */
async function copy(text: string) {
    try {
        await navigator.clipboard.writeText(text);
        root.toastSuccess(t("copied"));
    } catch (e) {
        root.toastError(t("copyFailed"));
    }
}
</script>

<style scoped lang="scss">
.image-page__back {
    display: inline-flex;
    align-items: center;
    gap: var(--dk-space-2);
    margin-bottom: var(--dk-space-3);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
    text-decoration: none;

    &:hover {
        color: var(--dk-color-text-strong);
    }
}

.image-page__head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--dk-space-3) var(--dk-space-4);
    margin-bottom: var(--dk-space-4);
}

.image-page__title-wrap {
    min-width: 0;
}

.image-page__title {
    margin: 0 0 var(--dk-space-2);
    color: var(--dk-color-text-strong);
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-xl);
    font-weight: 500;
    letter-spacing: -0.01em;
    word-break: break-all;
}

.image-page__badges {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-2);
}

.image-page__badge {
    padding: 0 6px;
    border-radius: var(--dk-radius-pill);
    background: var(--dk-color-hover);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
    font-weight: 500;
    white-space: nowrap;

    &--on {
        color: var(--dk-color-status-active);
    }

    &--update {
        background: color-mix(in srgb, var(--dk-color-accent) 18%, transparent);
        color: var(--dk-color-accent-text);
    }
}

.image-page__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--dk-space-2);
}

.image-page__mono {
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-sm);
}

.image-page__code {
    padding: 1px 5px;
    border-radius: var(--dk-radius-sm);
    background: var(--dk-color-hover);
    color: var(--dk-color-text-strong);
    font-size: 0.85em;
    word-break: break-all;

    &--small {
        font-size: 0.75em;
    }
}

.image-page__link {
    color: var(--dk-color-accent-text);
    text-decoration: none;

    &:hover {
        text-decoration: underline;
    }
}

.image-page__more {
    padding: 0;
    border: 0;
    background: none;
    color: var(--dk-color-accent-text);
    font-size: var(--dk-font-size-sm);
}

.image-page__state {
    color: var(--dk-color-text-strong);

    &::before {
        display: inline-block;
        width: 7px;
        height: 7px;
        margin-right: var(--dk-space-2);
        border-radius: 50%;
        background: var(--dk-color-status-exited);
        content: "";
    }

    &--on::before {
        background: var(--dk-color-status-active);
    }
}

.image-overview {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--dk-space-4);
    align-items: start;
    margin-top: var(--dk-space-3);

    @media (max-width: 991.98px) {
        grid-template-columns: minmax(0, 1fr);
    }
}

.image-overview__wide {
    grid-column: 1 / -1;
}

.image-facts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--dk-space-3) var(--dk-space-4);
    margin: 0;
    padding: var(--dk-space-4);
    border-top: 1px solid var(--dk-color-border);

    dt {
        margin-bottom: 2px;
        color: var(--dk-color-text-muted);
        font-size: var(--dk-font-size-xs);
        font-weight: 500;
    }

    dd {
        margin: 0;
        min-width: 0;
        color: var(--dk-color-text-strong);
    }
}

.image-facts__wide {
    grid-column: 1 / -1;
}

.image-facts__id {
    display: flex;
    align-items: flex-start;
    gap: var(--dk-space-2);
}

.image-facts__copy {
    padding: 0 4px;
    border: 0;
    background: none;
    color: var(--dk-color-text-muted);

    &:hover {
        color: var(--dk-color-text-strong);
    }
}

.image-facts__list {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
}

.image-kv {
    margin: 0;
    padding: 0;
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-xs);
    list-style: none;

    li {
        padding: 2px 0;
        overflow-wrap: anywhere;
    }
}

.image-kv__key {
    color: var(--dk-color-text-strong);
}

.image-kv__value {
    color: var(--dk-color-text-muted);
}

.image-users {
    margin: 0;
    padding: 0;
    list-style: none;

    li {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--dk-space-2);
        padding: var(--dk-space-2) var(--dk-space-4);
        border-top: 1px solid var(--dk-color-border);
        font-size: var(--dk-font-size-sm);
    }
}

.image-users__stack {
    font-size: var(--dk-font-size-xs);
}

// Layers
#image-panel-layers,
.image-scan,
.image-noscan {
    margin-top: var(--dk-space-3);
}

.image-layers__head {
    flex-wrap: wrap;
}

.image-sig .dk-panel__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--dk-space-2);
}

.image-sig__state {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--dk-space-2);

    :deep(.sig-badge) {
        font-size: var(--dk-font-size-sm);
        font-weight: 600;
    }
}

.image-sig__explain {
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
}

.image-sig__signer,
.image-sig__message {
    overflow-wrap: anywhere;
}

.image-prov {
    margin-top: var(--dk-space-2);
    padding-top: var(--dk-space-3);
    border-top: 1px solid var(--dk-color-border);
}

.image-prov__state {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: var(--dk-font-size-sm);
    font-weight: 600;

    &--verified {
        color: var(--dk-color-status-active);
    }

    &--present,
    &--unchecked {
        color: var(--dk-color-text);
    }

    &--invalid {
        color: var(--dk-color-status-exited);
    }

    &--error {
        color: var(--dk-color-maintenance);
    }
}

.image-prov__repo {
    overflow-wrap: anywhere;
}

.image-sig__rules {
    margin-left: var(--dk-space-2);
    font-size: var(--dk-font-size-xs);
}

.image-layers__hint {
    display: flex;
    align-items: baseline;
    gap: var(--dk-space-2);
    margin: 0;
    padding: var(--dk-space-2) var(--dk-space-4);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.image-layers__toggle {
    margin: 0 0 0 auto;
    font-size: var(--dk-font-size-sm);
}

.image-layers {
    margin: 0;
    padding: 0;
    list-style: none;
}

.image-layer {
    display: grid;
    grid-template-columns: 2rem minmax(0, 1fr) 9rem;
    gap: var(--dk-space-3);
    align-items: start;
    padding: var(--dk-space-2) var(--dk-space-4);
    border-top: 1px solid var(--dk-color-border);

    &--empty {
        .image-layer__step,
        .image-layer__size {
            color: var(--dk-color-text-muted);
        }
    }

    &--highlight {
        outline: none;
        background: color-mix(in srgb, var(--dk-color-accent) 10%, transparent);
        box-shadow: inset 3px 0 0 var(--dk-color-accent);
    }

    @media (max-width: 575.98px) {
        grid-template-columns: 1.5rem minmax(0, 1fr);

        .image-layer__size {
            grid-column: 2;
            align-items: flex-start;
        }
    }
}

.image-layer__index {
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
    font-variant-numeric: tabular-nums;
    line-height: 1.8;
    text-align: right;
}

.image-layer__main {
    min-width: 0;
}

.image-layer__step {
    display: -webkit-box;
    overflow: hidden;
    color: var(--dk-color-text-strong);
    font-size: var(--dk-font-size-xs);
    white-space: pre-wrap;
    word-break: break-all;
    cursor: pointer;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;

    &--open {
        display: block;
        -webkit-line-clamp: unset;
    }
}

.image-layer__meta {
    display: block;
    margin-top: 2px;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.image-layer__vulns {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-2);
    margin-top: var(--dk-space-1, 4px);
    padding: 2px 8px 2px 4px;
    border: 1px solid var(--dk-color-border);
    border-radius: 6px;
    background: var(--dk-color-surface-sunken);
    color: var(--dk-color-text);
    font-size: var(--dk-font-size-xs);

    &:hover {
        border-color: var(--dk-color-accent);
    }
}

.image-layer__sources {
    color: var(--dk-color-text-muted);
}

.image-layer__size {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
    font-size: var(--dk-font-size-sm);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}

.image-layer__bar {
    display: block;
    width: 100%;
    max-width: 9rem;
    height: 4px;
    overflow: hidden;
    border-radius: 2px;
    background: var(--dk-color-hover);

    span {
        display: block;
        height: 100%;
        background: var(--dk-color-meter);
    }
}

// Scan tabs
.image-scan {
    padding: var(--dk-space-3) var(--dk-space-4) var(--dk-space-4);
}

.image-scan__summary {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-2) var(--dk-space-3);
    margin-bottom: var(--dk-space-3);
}

.image-scan__meta {
    flex: 1 1 auto;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.image-scan__link {
    font-size: var(--dk-font-size-sm);
}

.image-noscan {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--dk-space-2);
    padding: var(--dk-space-6, 40px) var(--dk-space-4);
    text-align: center;

    p {
        margin: 0;
        color: var(--dk-color-text-muted);
    }
}

.image-noscan__icon {
    color: var(--dk-color-text-muted);
    font-size: 1.75rem;
}
</style>
