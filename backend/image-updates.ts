/**
 * Image update checks for the stacks of this host.
 *
 * For each image a managed stack uses, the digest the registry serves for
 * its tag now is compared with the digests of the local image. The registry
 * is asked with a HEAD request for the manifest, with an anonymous token
 * where the registry wants one; Docker Hub doesn't count those requests
 * towards its pull limit. Runs every few hours (Settings → Image updates:
 * on or off, 1, 6, 12 or 24 hours; default every 6), and on request.
 */
import childProcessAsync from "promisify-child-process";
import { parse as parseYAML } from "yaml";
import dotenv from "dotenv";
import { log } from "./log";
import { Stack } from "./stack";
import { HoutamaServer } from "./houtama-server";
import { envsubstYAML } from "../common/util-common";
import { Settings } from "./settings";

/** update: a newer image is out; current: up to date; unknown: can't tell (local build, pinned digest, no registry digest); error: the registry didn't answer */
export type ImageStatus = "update" | "current" | "unknown" | "error";

export interface ImageResult {
    status: ImageStatus;
    /** Why, for unknown and error */
    reason?: string;
}

export interface StackImage {
    service: string;
    image: string;
    status: ImageStatus;
    reason?: string;
}

export interface ImageUpdateReport {
    /** ISO time of the last finished check, or null before the first */
    checkedAt: string | null;
    checking: boolean;
    /** Images of each managed stack */
    stacks: Record<string, StackImage[]>;
}

export interface ImageRef {
    /** Host as written, docker.io for Docker Hub */
    registry: string;
    /** Path in the registry, library/nginx for nginx */
    repository: string;
    tag: string;
    /** Pinned to a digest (image@sha256:...): never updates */
    pinned: boolean;
}

/** How often the image check may run, in hours; the default */
export const IMAGE_CHECK_HOURS = [ 1, 6, 12, 24 ];
const DEFAULT_CHECK_HOURS = 6;

/**
 * The image check settings of this host
 * @returns Whether the check runs on its own, and every how many hours
 */
export async function imageCheckSettings(): Promise<{ enabled: boolean; hours: number }> {
    const enabled = await Settings.get("imageUpdateCheck");
    const hours = Number(await Settings.get("imageUpdateHours"));
    return {
        enabled: enabled !== false,
        hours: IMAGE_CHECK_HOURS.includes(hours) ? hours : DEFAULT_CHECK_HOURS,
    };
}
const FIRST_CHECK_DELAY = 2 * 60 * 1000;
const CONCURRENCY = 3;
const TIMEOUT = 15_000;

const MANIFEST_TYPES = [
    "application/vnd.oci.image.index.v1+json",
    "application/vnd.docker.distribution.manifest.list.v2+json",
    "application/vnd.oci.image.manifest.v1+json",
    "application/vnd.docker.distribution.manifest.v2+json",
].join(", ");

/**
 * Split an image reference as compose writes it
 * @param image e.g. nginx, ghcr.io/owner/app:1.2, localhost:5000/x
 * @returns Its parts
 */
export function parseImageRef(image: string): ImageRef {
    let rest = image.trim();
    const pinned = rest.includes("@");
    rest = rest.split("@")[0];

    let registry = "docker.io";
    const slash = rest.indexOf("/");
    if (slash > 0) {
        const first = rest.slice(0, slash);
        if (first.includes(".") || first.includes(":") || first === "localhost") {
            registry = first;
            rest = rest.slice(slash + 1);
        }
    }

    let tag = "latest";
    const colon = rest.lastIndexOf(":");
    if (colon > rest.lastIndexOf("/")) {
        tag = rest.slice(colon + 1);
        rest = rest.slice(0, colon);
    }

    if ((registry === "docker.io" || registry === "index.docker.io") && !rest.includes("/")) {
        rest = "library/" + rest;
    }
    return {
        registry: registry === "index.docker.io" ? "docker.io" : registry,
        repository: rest,
        tag,
        pinned,
    };
}

/**
 * Base URL of a registry's API. Registries on this machine are often plain HTTP.
 * @param registry Registry host
 * @returns URL without a trailing slash
 */
function registryBase(registry: string): string {
    if (registry === "docker.io") {
        return "https://registry-1.docker.io";
    }
    const host = registry.split(":")[0];
    const local = host === "localhost" || host === "127.0.0.1";
    return (local ? "http://" : "https://") + registry;
}

/**
 * Parse a WWW-Authenticate: Bearer realm="...",service="...",scope="..." header
 * @param header Header value
 * @returns Its parameters, or undefined if it isn't a Bearer challenge
 */
export function parseChallenge(header: string | null): Record<string, string> | undefined {
    if (!header || !/^bearer\s/i.test(header)) {
        return undefined;
    }
    const params: Record<string, string> = {};
    for (const match of header.slice(7).matchAll(/(\w+)="([^"]*)"/g)) {
        params[match[1].toLowerCase()] = match[2];
    }
    return params;
}

/**
 * The digest the registry serves for an image's tag
 * @param ref Image reference
 * @param fetchFn fetch, replaceable in tests
 * @returns Digest (sha256:...)
 */
export async function remoteDigest(ref: ImageRef, fetchFn: typeof fetch = fetch): Promise<string> {
    const url = `${registryBase(ref.registry)}/v2/${ref.repository}/manifests/${encodeURIComponent(ref.tag)}`;
    const headers: Record<string, string> = {
        Accept: MANIFEST_TYPES,
    };

    let res = await fetchFn(url, {
        method: "HEAD",
        headers,
        signal: AbortSignal.timeout(TIMEOUT),
    });

    if (res.status === 401) {
        const challenge = parseChallenge(res.headers.get("www-authenticate"));
        if (!challenge?.realm) {
            throw new Error("the registry wants a login");
        }
        const tokenUrl = new URL(challenge.realm);
        if (challenge.service) {
            tokenUrl.searchParams.set("service", challenge.service);
        }
        tokenUrl.searchParams.set("scope", challenge.scope ?? `repository:${ref.repository}:pull`);
        const tokenRes = await fetchFn(tokenUrl, {
            signal: AbortSignal.timeout(TIMEOUT),
        });
        if (!tokenRes.ok) {
            throw new Error(`no anonymous access (${tokenRes.status})`);
        }
        const body = await tokenRes.json() as { token?: string; access_token?: string };
        const token = body.token ?? body.access_token;
        if (!token) {
            throw new Error("no token from the registry");
        }
        headers.Authorization = `Bearer ${token}`;
        res = await fetchFn(url, {
            method: "HEAD",
            headers,
            signal: AbortSignal.timeout(TIMEOUT),
        });
    }

    if (!res.ok) {
        throw new Error(res.status === 404 ? "tag not found in the registry" : `the registry answered ${res.status}`);
    }
    const digest = res.headers.get("docker-content-digest");
    if (!digest) {
        throw new Error("the registry sent no digest");
    }
    return digest;
}

/**
 * Digests the local image was pulled with ("RepoDigests")
 * @param image Image as in compose.yaml
 * @returns Digests, empty for an image that was built here or isn't pulled
 */
async function localDigests(image: string): Promise<string[]> {
    try {
        const res = await childProcessAsync.spawn("docker", [ "image", "inspect", "--format", "{{json .RepoDigests}}", image ], {
            encoding: "utf-8",
        });
        const list = JSON.parse(res.stdout?.toString().trim() || "[]");
        return Array.isArray(list) ? list.map((item: string) => item.split("@")[1]).filter(Boolean) : [];
    } catch (e) {
        return [];
    }
}

/**
 * Check one image
 * @param image Image as in compose.yaml
 * @returns Result
 */
async function checkImage(image: string): Promise<ImageResult> {
    const ref = parseImageRef(image);
    if (ref.pinned) {
        return {
            status: "unknown",
            reason: "pinned to a digest",
        };
    }
    const local = await localDigests(image);
    if (local.length === 0) {
        return {
            status: "unknown",
            reason: "not pulled from a registry",
        };
    }
    try {
        const digest = await remoteDigest(ref);
        return {
            status: local.includes(digest) ? "current" : "update",
        };
    } catch (e) {
        return {
            status: "error",
            reason: e instanceof Error ? e.message : String(e),
        };
    }
}

/**
 * The images of a stack's services, with .env variables substituted
 * @param composeYAML compose.yaml
 * @param composeENV .env
 * @returns Service and image, for services that name an image
 */
export function stackImages(composeYAML: string, composeENV: string): { service: string; image: string }[] {
    try {
        const env = dotenv.parse(composeENV ?? "");
        const config = parseYAML(envsubstYAML(composeYAML, env)) ?? {};
        const services = config.services && typeof config.services === "object" ? config.services : {};
        return Object.entries(services as Record<string, { image?: unknown }>)
            .filter(([ , service ]) => typeof service?.image === "string" && service.image !== "")
            .map(([ service, value ]) => ({
                service,
                image: String(value.image),
            }));
    } catch (e) {
        return [];
    }
}

/** Results of the last check, shared by all sockets */
export class ImageUpdateChecker {
    static instance: ImageUpdateChecker;

    protected results = new Map<string, ImageResult>();
    protected stacks: Record<string, { service: string; image: string }[]> = {};
    protected checkedAt: string | null = null;
    protected running: Promise<void> | null = null;
    protected timer: NodeJS.Timeout | null = null;

    constructor(protected server: HoutamaServer) {
        ImageUpdateChecker.instance = this;
    }

    /** Check soon after start, then as often as the settings say */
    start() {
        this.schedule(FIRST_CHECK_DELAY);
    }

    /**
     * Plan the next check; after the settings changed, call without a delay
     * to plan it from the last check
     * @param delay Milliseconds until the check, instead of the interval
     */
    async schedule(delay?: number) {
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        const { enabled, hours } = await imageCheckSettings();
        if (!enabled) {
            return;
        }
        if (delay === undefined) {
            const last = this.checkedAt ? Date.parse(this.checkedAt) : Date.now();
            delay = Math.max(FIRST_CHECK_DELAY, last + hours * 3600000 - Date.now());
        }
        this.timer = setTimeout(() => {
            this.timer = null;
            this.check()
                .catch(e => log.warn("imageUpdates", e))
                .finally(() => this.schedule(hours * 3600000));
        }, delay);
    }

    /**
     * Check all images of the managed stacks; a check already running is reused
     * @returns When done
     */
    check(): Promise<void> {
        if (!this.running) {
            this.running = this.runCheck().finally(() => {
                this.running = null;
            });
        }
        return this.running;
    }

    protected async runCheck() {
        const stackList = await Stack.getStackList(this.server, true);
        const stacks: Record<string, { service: string; image: string }[]> = {};
        for (const [ name, stack ] of stackList) {
            if (stack.isManagedByHoutama) {
                stacks[name] = stackImages(stack.composeYAML, stack.composeENV);
            }
        }

        const queue = [ ...new Set(Object.values(stacks).flat().map(item => item.image)) ];
        const results = new Map<string, ImageResult>();
        const worker = async () => {
            for (let image = queue.shift(); image; image = queue.shift()) {
                results.set(image, await checkImage(image));
            }
        };
        await Promise.all(Array.from({ length: CONCURRENCY }, worker));

        this.stacks = stacks;
        this.results = results;
        this.checkedAt = new Date().toISOString();
        const updates = [ ...results.values() ].filter(result => result.status === "update").length;
        log.info("imageUpdates", `Checked ${results.size} images, ${updates} with updates`);
    }

    /**
     * After a stack was updated: check its images again
     * @param name Stack name
     */
    async recheckStack(name: string) {
        const stack = await Stack.getStack(this.server, name);
        const images = stackImages(stack.composeYAML, stack.composeENV);
        this.stacks[name] = images;
        for (const image of new Set(images.map(item => item.image))) {
            this.results.set(image, await checkImage(image));
        }
    }

    /** @returns The last results, by stack */
    report(): ImageUpdateReport {
        const stacks: Record<string, StackImage[]> = {};
        for (const [ name, images ] of Object.entries(this.stacks)) {
            stacks[name] = images.map(item => ({
                ...item,
                ...(this.results.get(item.image) ?? { status: "unknown" as const }),
            }));
        }
        return {
            checkedAt: this.checkedAt,
            checking: this.running !== null,
            stacks,
        };
    }
}
