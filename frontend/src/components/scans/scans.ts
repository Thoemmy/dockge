/** Vulnerability scans as the agent events return them (backend/scans.ts) */

export const SEVERITIES = [ "critical", "high", "medium", "low", "unknown" ] as const;
export type Severity = typeof SEVERITIES[number];
export type ScanCounts = Record<Severity, number>;

export interface ScanSettings {
    enabled: boolean;
    afterUpdate: boolean;
    schedule: "off" | "daily" | "weekly";
    image: string;
}

export interface ScanSummary {
    scannedAt: string;
    counts: ScanCounts;
    fixable: number;
}

export interface ScanStatus {
    settings: ScanSettings;
    queued: string[];
    scanning: string | null;
    lastRun: string | null;
    errors: Record<string, string>;
}

export interface Finding {
    id: string;
    pkg: string;
    installed: string;
    fixed: string;
    severity: Severity;
    title: string;
    url: string;
    target: string;
    /** os: from the image's OS packages; lang: a library an app brought. Missing in older scans */
    kind?: "os" | "lang";
    /** Trivy's package type: debian, alpine, npm, gobinary, ... */
    type?: string;
    /** DiffID of the layer that added the package */
    layer?: string;
}

/** Where a finding comes from, to group and filter by */
export interface FindingSource {
    /** Stable key: "os" or an ecosystem such as "npm" */
    key: string;
    /** Debian 12.8, npm, Go, ... */
    label: string;
    /** From the OS packages of the image (its base) */
    os: boolean;
}

/** Language package types of Trivy, by ecosystem */
const ECOSYSTEMS: [ string, string[] ][] = [
    [ "npm", [ "npm", "node-pkg", "yarn", "pnpm", "bun" ]],
    [ "Go", [ "gobinary", "gomod" ]],
    [ "Python", [ "python-pkg", "pip", "pipenv", "poetry", "uv" ]],
    [ "Java", [ "jar", "pom", "gradle", "sbt" ]],
    [ "Ruby", [ "gemspec", "bundler" ]],
    [ "Rust", [ "cargo", "rustbinary" ]],
    [ "PHP", [ "composer", "composer-vendor" ]],
    [ ".NET", [ "nuget", "dotnet-core", "dotnet-deps", "packages-props" ]],
    [ "Swift", [ "swift", "cocoapods" ]],
    [ "Dart", [ "pub" ]],
    [ "Elixir", [ "hex" ]],
    [ "C/C++", [ "conan" ]],
];

/**
 * Where a finding comes from: the image's OS (its base) or an app's
 * libraries, by ecosystem
 * @param f Finding
 * @param ref The image's name in the scan, which OS targets start with
 * @returns Source
 */
export function findingSource(f: Finding, ref: string): FindingSource {
    // Older scans have no kind: language packages are files in the image
    const os = f.kind ? f.kind === "os" : !!ref && f.target.startsWith(ref);
    if (os) {
        // Trivy names the OS in the target: "nginx:alpine (alpine 3.20.3)"
        const name = /\(([^()]+)\)\s*$/.exec(f.target)?.[1] ?? f.type ?? "";
        return {
            key: "os",
            label: name ? name.charAt(0).toUpperCase() + name.slice(1) : "OS",
            os: true,
        };
    }
    const type = f.type ?? "";
    const ecosystem = ECOSYSTEMS.find(([ , types ]) => types.includes(type))?.[0];
    const label = ecosystem ?? (type || "App");
    return {
        key: label,
        label,
        os: false,
    };
}
export interface ImageScan extends ScanSummary {
    imageId: string;
    ref: string;
    trivyVersion: string;
    findings: Finding[];
    /** Packages found; 0 for scans made before packages were listed */
    packages: number;
}

/** A package of an image (backend/sbom.ts) */
export interface ImagePackage {
    name: string;
    version: string;
    type: string;
    purl: string;
    licenses: string;
    target: string;
}

/** A package found by a search, with the images that have it */
export interface PackageMatch {
    name: string;
    version: string;
    type: string;
    purl: string;
    licenses: string;
    images: { id: string; ref: string }[];
}

/** Where an image stands with scanning */
export type ScanState = "scanning" | "queued" | "error" | "scanned" | "none";

/**
 * Where an image stands with scanning
 * @param id Image ID
 * @param status Scan queue
 * @param summary Its stored scan
 * @returns State
 */
export function scanState(id: string, status: ScanStatus | null, summary?: ScanSummary): ScanState {
    if (status?.scanning === id) {
        return "scanning";
    }
    if (status?.queued.includes(id)) {
        return "queued";
    }
    if (status?.errors[id] && !summary) {
        return "error";
    }
    return summary ? "scanned" : "none";
}

/**
 * Total findings
 * @param counts Counts per severity
 * @returns Sum
 */
export function totalFindings(counts: ScanCounts): number {
    return SEVERITIES.reduce((sum, s) => sum + counts[s], 0);
}

/**
 * The worst severity with findings
 * @param counts Counts per severity
 * @returns Severity, or null without findings
 */
export function worstSeverity(counts: ScanCounts): Severity | null {
    return SEVERITIES.find(s => counts[s] > 0) ?? null;
}

/**
 * A number to sort images by: critical first, then high, ...
 * @param counts Counts per severity, or undefined when not scanned
 * @returns Sort weight, -1 when not scanned
 */
export function severityWeight(counts?: ScanCounts): number {
    if (!counts) {
        return -1;
    }
    return counts.critical * 1e9 + counts.high * 1e6 + counts.medium * 1e3 + counts.low;
}

/** One vulnerability across all images of a host (Security page) */
export interface VulnEntry {
    id: string;
    severity: Severity;
    cvss: number;
    title: string;
    url: string;
    packages: { pkg: string; installed: string; fixed: string }[];
    images: string[];
    running: boolean;
    fixable: boolean;
    kev: boolean;
    kevDue?: string;
    ransomware: boolean;
    epss?: number;
    score: number;
}

export interface ImageEntry {
    id: string;
    ref: string;
    counts: ScanCounts;
    total: number;
    kev: number;
    running: number;
    score: number;
    scannedAt: string;
}

export interface FeedStatus {
    kevUpdated: string | null;
    epssUpdated: string | null;
    error: string | null;
}

export interface SecurityOverview {
    enabled: boolean;
    imagesScanned: number;
    imagesTotal: number;
    counts: ScanCounts;
    runningTotal: number;
    knownExploited: number;
    likelyExploited: number;
    runningCriticalHigh: number;
    overdueKev: number;
    priority: number;
    vulns: VulnEntry[];
    images: ImageEntry[];
    feeds: FeedStatus;
    lastScan: string | null;
}

/** EPSS probability from which a CVE counts as likely exploited (backend: LIKELY_EPSS) */
export const LIKELY_EPSS = 0.1;

/**
 * How urgent a priority score is
 * @param score 0..100
 * @returns A severity to colour it by
 */
export function scoreTone(score: number): Severity {
    if (score >= 80) {
        return "critical";
    }
    if (score >= 60) {
        return "high";
    }
    if (score >= 35) {
        return "medium";
    }
    return "low";
}

/**
 * EPSS as a percentage: "12 %", "0.4 %"
 * @param epss 0..1
 * @returns Text
 */
export function epssText(epss: number): string {
    const pct = epss * 100;
    return `${pct >= 10 ? Math.round(pct) : pct >= 1 ? pct.toFixed(1) : pct.toFixed(2)} %`;
}

/**
 * Whether a KEV due date has passed
 * @param due ISO date
 * @returns Overdue
 */
export function kevOverdue(due?: string): boolean {
    return !!due && due < new Date().toISOString().slice(0, 10);
}
