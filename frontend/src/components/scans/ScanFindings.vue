<template>
    <div class="scan-findings">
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
import { SEVERITIES } from "./scans";
import type { Finding, ImageScan, Severity } from "./scans";

const props = defineProps<{
    scan: ImageScan;
    /** Grow with the page instead of scrolling inside */
    fill?: boolean;
}>();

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
const showTarget = (f: Finding) => !!f.target && !f.target.startsWith(props.scan.ref || "\0");
</script>

<style scoped lang="scss">
@import "./scan-table.scss";
</style>
