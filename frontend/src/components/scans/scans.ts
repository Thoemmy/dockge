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
}

export interface ImageScan extends ScanSummary {
    imageId: string;
    ref: string;
    trivyVersion: string;
    findings: Finding[];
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
