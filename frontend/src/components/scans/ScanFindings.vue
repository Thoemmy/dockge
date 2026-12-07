<template>
    <div class="scan-findings">
        <div v-if="scan.findings.length > 0" class="scan-sources" role="group" :aria-label="$t('scanSourceFilter')">
            <button type="button" class="scan-source" :class="{ active: source === '' }" :aria-pressed="source === ''" @click="pickSource('')">
                {{ $t("scanSourceAll") }} · {{ scan.findings.length }}
            </button>
            <button
                v-for="s in sources"
                :key="s.key"
                type="button"
                class="scan-source"
                :class="[ { active: source === s.key }, s.os ? 'scan-source--os' : 'scan-source--lang' ]"
                :aria-pressed="source === s.key"
                @click="pickSource(s.key)"
            >
                {{ s.label }}<span v-if="s.os" class="scan-source__hint"> · {{ $t("scanSourceBase") }}</span> · {{ s.count }}
            </button>
            <button v-if="layer" type="button" class="scan-source scan-source--layer active" :title="$t('scanLayerClear')" @click="emit('update:layer', '')">
                {{ $t("scanLayerOnly", [ layerIndex(layer) ?? "?" ]) }} <font-awesome-icon icon="times" aria-hidden="true" />
            </button>
        </div>
        <div v-if="scan.findings.length > 0" class="scan-filters">
            <div class="scan-chips" role="group" :aria-label="$t('scanSeverityFilter')">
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
            <label class="form-check scan-fixable">
                <input v-model="fixableOnly" type="checkbox" class="form-check-input">
                <span class="form-check-label">{{ $t("scanFixableOnly") }}</span>
            </label>
            <input v-model="search" type="search" class="form-control form-control-sm scan-search" :placeholder="$t('scanSearch')" :aria-label="$t('scanSearch')">
        </div>

        <p v-if="scan.findings.length === 0" class="scan-empty scan-clean">
            <font-awesome-icon icon="check-circle" aria-hidden="true" /> {{ $t("scanNoFindings") }}
        </p>
        <p v-else-if="filtered.length === 0" class="scan-empty">{{ $t("scanNoMatching") }}</p>
        <div v-else class="scan-table-wrap" :class="{ 'scan-table-wrap--fill': fill }">
            <table class="scan-table">
                <thead>
                    <tr>
                        <th scope="col">{{ $t("scanSeverity") }}</th>
                        <th scope="col">{{ $t("scanVulnerability") }}</th>
                        <th scope="col">{{ $t("scanPackage") }}</th>
                        <th scope="col">{{ $t("scanSource") }}</th>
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
                        <td class="scan-table__source" :data-label="$t('scanSource')">
                            <span class="scan-source-tag" :class="sourceOf(f).os ? 'scan-source-tag--os' : 'scan-source-tag--lang'">{{ sourceOf(f).label }}</span>
                            <button v-if="layers && f.layer && layerIndex(f.layer) !== undefined" type="button" class="scan-layer-link" :title="layerStep(f.layer)" @click="emit('open-layer', layerIndex(f.layer) as number)">
                                {{ $t("scanLayer", [ layerIndex(f.layer) ]) }}
                            </button>
                        </td>
                        <td class="scan-table__mono" :data-label="$t('scanInstalled')">{{ f.installed }}</td>
                        <td class="scan-table__mono" :data-label="$t('scanFixedIn')">{{ f.fixed || "–" }}</td>
                    </tr>
                </tbody>
            </table>
            <button v-if="filtered.length > visible.length" type="button" class="scan-more" @click="limit += PAGE">
                {{ $t("scanShowMore", [ filtered.length - visible.length ]) }}
            </button>
        </div>
    </div>
</template>

<script setup lang="ts">
/**
 * The findings of an image's latest scan: severity, vulnerability with its
 * link, package, installed and fixed version; filter by severity, only
 * fixable ones, or search. In the findings dialog and on the image page.
 */
import { computed, ref, watch } from "vue";
import { SEVERITIES, findingSource } from "./scans";
import type { Finding, FindingSource, ImageScan, Severity } from "./scans";

const props = defineProps<{
    scan: ImageScan;
    /** Grow with the page instead of scrolling inside */
    fill?: boolean;
    /** The image's build steps: shows the layer each finding came from */
    layers?: { index: number; diffId: string; createdBy: string }[];
    /** Show only the findings of this layer (DiffID) */
    layer?: string;
}>();

const emit = defineEmits<{
    (e: "update:layer", diffId: string): void;
    /** Show this build step (its number) */
    (e: "open-layer", index: number): void;
}>();

const source = ref("");

/** Source per finding, worked out once per scan */
const sourceMap = computed(() => new Map(props.scan.findings.map(f => [ f, findingSource(f, props.scan.ref) ])));
const sourceOf = (f: Finding): FindingSource => sourceMap.value.get(f) ?? findingSource(f, props.scan.ref);

/** The sources with their number of findings: the OS first, then by count */
const sources = computed(() => {
    const byKey = new Map<string, FindingSource & { count: number }>();
    for (const f of props.scan.findings) {
        const s = sourceOf(f);
        const entry = byKey.get(s.key) ?? { ...s,
            count: 0 };
        entry.count++;
        byKey.set(s.key, entry);
    }
    return [ ...byKey.values() ].sort((a, b) => Number(b.os) - Number(a.os) || b.count - a.count || a.label.localeCompare(b.label));
});

/**
 * Show only one source, or all
 * @param key Source key, "" for all
 */
function pickSource(key: string) {
    source.value = key;
    limit.value = PAGE;
}

const layerByDiff = computed(() => new Map((props.layers ?? []).filter(l => l.diffId).map(l => [ l.diffId, l ])));
/**
 * Number of the build step that made a layer
 * @param diffId Layer DiffID
 * @returns Step number, undefined when not known
 */
const layerIndex = (diffId: string) => layerByDiff.value.get(diffId)?.index;
/**
 * The build step that made a layer
 * @param diffId Layer DiffID
 * @returns Step, "" when not known
 */
const layerStep = (diffId: string) => layerByDiff.value.get(diffId)?.createdBy ?? "";

const PAGE = 200;

const severities = ref(new Set<Severity>());
const fixableOnly = ref(false);
const search = ref("");
const limit = ref(PAGE);

const presentSeverities = computed(() => SEVERITIES.filter(s => props.scan.counts[s] > 0));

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
    return props.scan.findings.filter((f) => {
        if (severities.value.size > 0 && !severities.value.has(f.severity)) {
            return false;
        }
        if (fixableOnly.value && !f.fixed) {
            return false;
        }
        if (source.value && sourceOf(f).key !== source.value) {
            return false;
        }
        if (props.layer && f.layer !== props.layer) {
            return false;
        }
        if (query) {
            return `${f.id} ${f.pkg} ${f.title} ${f.target}`.toLowerCase().includes(query);
        }
        return true;
    });
});
watch([ fixableOnly, search, () => props.layer ], () => {
    limit.value = PAGE;
});
const visible = computed(() => filtered.value.slice(0, limit.value));

/**
 * Whether to show where a finding is: for language packages (a file in the
 * image), not for the image's OS packages, which all share one target
 * @param f Finding
 * @returns Whether to show it
 */
const showTarget = (f: Finding) => !!f.target && !f.target.startsWith(props.scan.ref || "\0");
</script>

<style scoped lang="scss">
@import "./scan-table.scss";
</style>
