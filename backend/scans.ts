/**
 * Vulnerability scans of this host's images with Trivy.
 *
 * Trivy runs in its own short-lived container (aquasec/trivy), started with
 * the Docker socket, so it reads the images straight from the local engine:
 * nothing is pulled and no registry login is needed. Its vulnerability
 * database is kept in the volume houtama-trivy-cache. One scan runs at a
 * time; the latest result of each image (by image ID) is stored in the table
 * image_scan, and rows of images that are gone are dropped.
 *
 * Off by default (Settings → Vulnerability scans): the first scan downloads
 * the Trivy image and its database. When on: scans on request, after a stack
 * update, and daily or weekly.
 */
import childProcessAsync from "promisify-child-process";
import { R } from "redbean-node";
import { log } from "./log";
import { Settings } from "./settings";
import { Stack } from "./stack";
import { HoutamaServer } from "./houtama-server";
import { stackImages } from "./image-updates";
import { normalizeRef } from "./images";
import { ValidationError } from "./util-server";

export const DEFAULT_TRIVY_IMAGE = "aquasec/trivy:0.77.0";
export const SCAN_SCHEDULES = [ "off", "daily", "weekly" ] as const;
export type ScanSchedule = typeof SCAN_SCHEDULES[number];
export const SEVERITIES = [ "critical", "high", "medium", "low", "unknown" ] as const;
export type Severity = typeof SEVERITIES[number];

const CACHE_VOLUME = "houtama-trivy-cache";
/** The first scan downloads the database, so allow plenty of time */
const SCAN_TIMEOUT = 20 * 60_000;
const FIRST_SCHEDULE_CHECK = 5 * 60_000;
const SCHEDULE_CHECK = 60 * 60_000;

export interface ScanSettings {
    enabled: boolean;
    /** Scan a stack's images after it was updated */
    afterUpdate: boolean;
    schedule: ScanSchedule;
    /** Trivy image to run */
    image: string;
}

export type ScanCounts = Record<Severity, number>;

export interface ScanSummary {
    /** ISO time */
    scannedAt: string;
    counts: ScanCounts;
    /** Findings with a fixed version */
    fixable: number;
}

export interface Finding {
    /** CVE-… or GHSA-… */
    id: string;
    pkg: string;
    installed: string;
    /** Version with the fix, "" when there is none */
    fixed: string;
    severity: Severity;
    title: string;
    url: string;
    /** Where it was found: the OS packages, or a file of a language package */
    target: string;
}

export interface ImageScan extends ScanSummary {
    imageId: string;
    ref: string;
    trivyVersion: string;
    findings: Finding[];
}

export interface ScanStatus {
    settings: ScanSettings;
    /** Image IDs waiting */
    queued: string[];
    /** Image ID being scanned */
    scanning: string | null;
    /** ISO time of the last scan of all images */
    lastRun: string | null;
    /** Why the last scan of an image failed, by image ID */
    errors: Record<string, string>;
}

/**
 * The scan settings of this host
 * @returns Settings, with defaults
 */
export async function scanSettings(): Promise<ScanSettings> {
    const [ enabled, afterUpdate, schedule, image ] = await Promise.all([
        Settings.get("vulnScan"),
        Settings.get("vulnScanAfterUpdate"),
        Settings.get("vulnScanSchedule"),
        Settings.get("vulnScanImage"),
    ]);
    return {
        enabled: enabled === true,
        afterUpdate: afterUpdate !== false,
        schedule: SCAN_SCHEDULES.includes(schedule) ? schedule : "weekly",
        image: typeof image === "string" && validTrivyImage(image) ? image : DEFAULT_TRIVY_IMAGE,
    };
}

/**
 * Whether a Trivy image reference may be used
 * @param image e.g. aquasec/trivy:0.77.0, ghcr.io/aquasecurity/trivy:latest
 * @returns Whether it looks like an image reference (and not an option)
 */
export function validTrivyImage(image: string): boolean {
    return image.length <= 200 && /^[a-z0-9][a-z0-9._/:@-]*$/.test(image);
}

/**
 * Check and save one scan setting
 * @param key Setting name: enabled, afterUpdate, schedule or image
 * @param value New value
 */
export async function setScanSetting(key: unknown, value: unknown) {
    const keys: Record<string, [ string, (v: unknown) => boolean ]> = {
        enabled: [ "vulnScan", v => typeof v === "boolean" ],
        afterUpdate: [ "vulnScanAfterUpdate", v => typeof v === "boolean" ],
        schedule: [ "vulnScanSchedule", v => typeof v === "string" && (SCAN_SCHEDULES as readonly string[]).includes(v) ],
        image: [ "vulnScanImage", v => typeof v === "string" && validTrivyImage(v.trim()) ],
    };
    if (typeof key !== "string" || !Object.hasOwn(keys, key) || !keys[key][1](value)) {
        throw new ValidationError(key === "image" ? "scanInvalidImage" : "Invalid setting");
    }
    await Settings.set(keys[key][0], typeof value === "string" ? value.trim() : value as boolean, "general");
}

/**
 * Severity from Trivy's spelling
 * @param value e.g. CRITICAL
 * @returns Severity
 */
function severityOf(value: unknown): Severity {
    const lower = String(value ?? "").toLowerCase();
    return (SEVERITIES as readonly string[]).includes(lower) ? lower as Severity : "unknown";
}

/**
 * Read Trivy's JSON report
 * @param report JSON from `trivy image --format json`
 * @returns Findings (one per vulnerability and package), counts and Trivy's version
 */
export function parseTrivyReport(report: string): { findings: Finding[]; counts: ScanCounts; fixable: number; version: string } {
    const data = JSON.parse(report);
    const findings: Finding[] = [];
    const seen = new Set<string>();
    for (const result of Array.isArray(data?.Results) ? data.Results : []) {
        for (const v of Array.isArray(result?.Vulnerabilities) ? result.Vulnerabilities : []) {
            const finding: Finding = {
                id: String(v.VulnerabilityID ?? ""),
                pkg: String(v.PkgName ?? ""),
                installed: String(v.InstalledVersion ?? ""),
                fixed: String(v.FixedVersion ?? ""),
                severity: severityOf(v.Severity),
                title: String(v.Title ?? "").slice(0, 300),
                url: typeof v.PrimaryURL === "string" && /^https:\/\//.test(v.PrimaryURL) ? v.PrimaryURL : "",
                target: String(result.Target ?? ""),
            };
            const key = `${finding.id} ${finding.pkg} ${finding.installed} ${finding.target}`;
            if (!finding.id || seen.has(key)) {
                continue;
            }
            seen.add(key);
            findings.push(finding);
        }
    }
    const order = (s: Severity) => SEVERITIES.indexOf(s);
    findings.sort((a, b) => order(a.severity) - order(b.severity) || a.id.localeCompare(b.id) || a.pkg.localeCompare(b.pkg));
    const counts = Object.fromEntries(SEVERITIES.map(s => [ s, 0 ])) as ScanCounts;
    for (const finding of findings) {
        counts[finding.severity]++;
    }
    return {
        findings,
        counts,
        fixable: findings.filter(f => f.fixed !== "").length,
        version: String(data?.Trivy?.Version ?? ""),
    };
}

/**
 * Run Trivy for one image in a container
 * @param target Image ID or name, as the local engine knows it
 * @param trivyImage Trivy image to run
 * @returns Trivy's JSON report
 */
async function runTrivy(target: string, trivyImage: string): Promise<string> {
    const res = await childProcessAsync.spawn("docker", [
        "run", "--rm",
        "-v", "/var/run/docker.sock:/var/run/docker.sock",
        "-v", `${CACHE_VOLUME}:/root/.cache/`,
        "-e", "TRIVY_NO_PROGRESS=true",
        trivyImage,
        "image", "--quiet", "--format", "json", "--scanners", "vuln", "--image-src", "docker",
        target,
    ], {
        encoding: "utf-8",
        maxBuffer: 256 * 1024 * 1024,
        timeout: SCAN_TIMEOUT,
    });
    return res.stdout?.toString() ?? "";
}

/**
 * The tagged images of this host
 * @returns Image ID and a name per image, and every repo:tag (normalized) to its ID
 */
async function localImages(): Promise<{ images: Map<string, string>; byRef: Map<string, string> }> {
    const res = await childProcessAsync.spawn("docker", [ "image", "ls", "--no-trunc", "--format", "json" ], {
        encoding: "utf-8",
        maxBuffer: 32 * 1024 * 1024,
    });
    const images = new Map<string, string>();
    const byRef = new Map<string, string>();
    for (const line of (res.stdout?.toString() ?? "").split("\n")) {
        if (!line.trim()) {
            continue;
        }
        try {
            const obj = JSON.parse(line);
            const id = String(obj.ID ?? "");
            const repo = String(obj.Repository ?? "");
            const tag = String(obj.Tag ?? "");
            if (!id) {
                continue;
            }
            if (repo && repo !== "<none>" && tag && tag !== "<none>") {
                const ref = `${repo}:${tag}`;
                if (!images.has(id)) {
                    images.set(id, ref);
                }
                byRef.set(normalizeRef(ref), id);
            } else if (!images.has(id)) {
                images.set(id, id);
            }
        } catch (e) {
            // Not JSON
        }
    }
    return {
        images,
        byRef,
    };
}

/**
 * A stored row as a summary
 * @param row Row of image_scan
 * @returns Summary
 */
function summaryOf(row: Record<string, unknown>): ScanSummary {
    return {
        scannedAt: String(row.scanned_at),
        counts: Object.fromEntries(SEVERITIES.map(s => [ s, Number(row[s] ?? 0) ])) as ScanCounts,
        fixable: Number(row.fixable ?? 0),
    };
}

/** The scan queue and schedule of this host */
export class VulnScanner {
    static instance: VulnScanner;

    protected queue: { id: string; ref: string }[] = [];
    protected scanning: string | null = null;
    protected errors = new Map<string, string>();
    protected running: Promise<void> | null = null;
    protected timer: NodeJS.Timeout | null = null;

    constructor(protected server: HoutamaServer) {
        VulnScanner.instance = this;
    }

    /** Check the schedule soon after start, then every hour */
    start() {
        this.timer = setTimeout(() => this.scheduleTick(), FIRST_SCHEDULE_CHECK);
    }

    /** Scan all images when the schedule says it's time */
    protected async scheduleTick() {
        try {
            const settings = await scanSettings();
            if (settings.enabled && settings.schedule !== "off") {
                const last = Date.parse(String(await Settings.get("vulnScanLastRun") ?? "")) || 0;
                const period = (settings.schedule === "daily" ? 1 : 7) * 24 * 3600_000;
                if (Date.now() - last >= period) {
                    await this.scanAll();
                }
            }
        } catch (e) {
            log.warn("scans", "Scheduled scan: " + (e instanceof Error ? e.message : e));
        }
        this.timer = setTimeout(() => this.scheduleTick(), SCHEDULE_CHECK);
    }

    /** @returns The queue and the settings */
    async status(): Promise<ScanStatus> {
        const lastRun = await Settings.get("vulnScanLastRun");
        return {
            settings: await scanSettings(),
            queued: this.queue.map(item => item.id),
            scanning: this.scanning,
            lastRun: typeof lastRun === "string" ? lastRun : null,
            errors: Object.fromEntries(this.errors),
        };
    }

    /**
     * Whether scans are on, or throw
     * @throws ValidationError when they are off
     */
    protected async requireEnabled() {
        if (!(await scanSettings()).enabled) {
            throw new ValidationError("scansOff");
        }
    }

    /**
     * Queue images to scan
     * @param ids Image IDs; unknown ones are skipped
     * @returns How many were queued
     */
    async scanImages(ids: string[]): Promise<number> {
        await this.requireEnabled();
        const { images } = await localImages();
        let added = 0;
        for (const id of ids) {
            const ref = images.get(id);
            if (ref && !this.queue.some(item => item.id === id) && this.scanning !== id) {
                this.queue.push({
                    id,
                    ref,
                });
                added++;
            }
        }
        this.process();
        return added;
    }

    /**
     * Queue all images, and drop the results of images that are gone
     * @returns How many were queued
     */
    async scanAll(): Promise<number> {
        await this.requireEnabled();
        const { images } = await localImages();
        await this.dropGone(new Set(images.keys()));
        await Settings.set("vulnScanLastRun", new Date().toISOString(), "general");
        return this.scanImages([ ...images.keys() ]);
    }

    /**
     * After a stack was updated: scan its images, if the settings say so
     * @param name Stack name
     */
    async afterUpdate(name: string) {
        const settings = await scanSettings();
        if (!settings.enabled || !settings.afterUpdate) {
            return;
        }
        const stack = await Stack.getStack(this.server, name);
        const { byRef } = await localImages();
        const ids = stackImages(stack.composeYAML, stack.composeENV)
            .map(item => byRef.get(normalizeRef(item.image)))
            .filter((id): id is string => !!id);
        await this.scanImages([ ...new Set(ids) ]);
    }

    /**
     * Delete stored scans of images that no longer exist
     * @param existing Image IDs of this host
     */
    async dropGone(existing: Set<string>) {
        const rows = await R.knex("image_scan").select("image_id");
        const gone = rows.map((row: { image_id: string }) => row.image_id).filter((id: string) => !existing.has(id));
        if (gone.length > 0) {
            await R.knex("image_scan").whereIn("image_id", gone).delete();
        }
    }

    /** Work through the queue, one image at a time */
    protected process() {
        if (this.running) {
            return;
        }
        this.running = (async () => {
            for (let item = this.queue.shift(); item; item = this.queue.shift()) {
                this.scanning = item.id;
                try {
                    await this.scanOne(item.id, item.ref);
                    this.errors.delete(item.id);
                } catch (e) {
                    const msg = scanError(e);
                    this.errors.set(item.id, msg);
                    log.warn("scans", `Scan of ${item.ref} failed: ${msg}`);
                }
            }
            this.scanning = null;
        })().finally(() => {
            this.running = null;
        });
    }

    /**
     * Scan one image and store the result
     * @param id Image ID
     * @param ref Name to show (repo:tag), or the ID
     */
    protected async scanOne(id: string, ref: string) {
        const { image } = await scanSettings();
        const started = Date.now();
        const report = parseTrivyReport(await runTrivy(id, image));
        const row = {
            image_id: id,
            image_ref: ref,
            scanned_at: new Date().toISOString(),
            trivy_version: report.version || image.split(":").pop() || "",
            ...report.counts,
            fixable: report.fixable,
            findings: JSON.stringify(report.findings),
        };
        await R.knex("image_scan").insert(row).onConflict("image_id").merge();
        log.info("scans", `Scanned ${ref} in ${Math.round((Date.now() - started) / 1000)} s: ${report.findings.length} findings`);
    }

    /**
     * Summaries of all stored scans
     * @returns By image ID
     */
    async summaries(): Promise<Map<string, ScanSummary>> {
        const rows = await R.knex("image_scan").select("image_id", "scanned_at", ...SEVERITIES, "fixable");
        return new Map(rows.map((row: Record<string, unknown>) => [ String(row.image_id), summaryOf(row) ]));
    }

    /**
     * The stored scan of one image, with its findings
     * @param id Image ID
     * @returns Scan, or null when it wasn't scanned
     */
    async imageScan(id: string): Promise<ImageScan | null> {
        const row = await R.knex("image_scan").where("image_id", id).first();
        if (!row) {
            return null;
        }
        let findings: Finding[] = [];
        try {
            findings = JSON.parse(row.findings);
        } catch (e) {
            // Broken row: shown without findings
        }
        return {
            ...summaryOf(row),
            imageId: id,
            ref: String(row.image_ref),
            trivyVersion: String(row.trivy_version ?? ""),
            findings,
        };
    }

    /**
     * Findings per managed stack, from the stored scans of its images
     * @returns By stack name: counts summed over its images, and how many of them are scanned
     */
    async stackReport(): Promise<Record<string, { counts: ScanCounts; images: number; scanned: number }>> {
        const [ stackList, { byRef }, summaries ] = await Promise.all([
            Stack.getStackList(this.server, true),
            localImages(),
            this.summaries(),
        ]);
        const report: Record<string, { counts: ScanCounts; images: number; scanned: number }> = {};
        for (const [ name, stack ] of stackList) {
            if (!stack.isManagedByHoutama) {
                continue;
            }
            const ids = new Set(stackImages(stack.composeYAML, stack.composeENV)
                .map(item => byRef.get(normalizeRef(item.image)))
                .filter((id): id is string => !!id));
            const counts = Object.fromEntries(SEVERITIES.map(s => [ s, 0 ])) as ScanCounts;
            let scanned = 0;
            for (const id of ids) {
                const summary = summaries.get(id);
                if (summary) {
                    scanned++;
                    for (const s of SEVERITIES) {
                        counts[s] += summary.counts[s];
                    }
                }
            }
            report[name] = {
                counts,
                images: ids.size,
                scanned,
            };
        }
        return report;
    }
}

/**
 * The useful line of a failed scan
 * @param e Error from running the container
 * @returns Message
 */
function scanError(e: unknown): string {
    const err = e as { stderr?: unknown; killed?: boolean; signal?: string | null; message?: string };
    if (err?.killed || err?.signal) {
        return "the scan took too long";
    }
    const stderr = String(err?.stderr ?? "").trim();
    const lines = stderr.split("\n").map(line => line.trim()).filter(Boolean);
    const line = lines.find(item => /FATAL|ERROR|Error/.test(item)) ?? lines[lines.length - 1] ?? err?.message ?? String(e);
    return line.replace(/^.*?(FATAL|ERROR)\s*/, "").replace(/^Fatal error\s*/i, "").replace(/^run error:\s*/i, "").trim().slice(0, 300);
}
