/**
 * Registry logins of this host.
 *
 * Houtama keeps no passwords of its own: a login runs `docker login`, which
 * stores it in Docker's config.json (or in the credential helper that file
 * names). `docker compose pull`, the image update check and later the
 * vulnerability scanner all read the same file, so one login serves them all.
 *
 * In the Houtama container that file lives in the data folder
 * (data/docker/config.json), so logins survive an update of the container,
 * unless DOCKER_CONFIG is set or /root/.docker/config.json is mounted.
 */
import fs from "fs";
import os from "os";
import path from "path";
import { spawn } from "child_process";
import { log } from "./log";
import { ValidationError } from "./util-server";

/** The key Docker uses for Docker Hub in config.json */
const DOCKER_HUB_KEY = "https://index.docker.io/v1/";
const TIMEOUT = 15_000;

export interface RegistryLogin {
    /** Registry host as shown, docker.io for Docker Hub */
    server: string;
    /** User name, when it can be read */
    username?: string;
    /** Where Docker keeps the password: in config.json, or in a credential helper */
    store: "file" | "helper";
    /** Name of the credential helper, for store "helper" */
    helper?: string;
}

export interface RegistryCredentials {
    username: string;
    password: string;
}

interface DockerConfig {
    auths?: Record<string, { auth?: string; username?: string; password?: string; identitytoken?: string }>;
    credsStore?: string;
    credHelpers?: Record<string, string>;
}

/**
 * The folder of Docker's client config (config.json)
 * @returns Absolute path
 */
export function dockerConfigDir(): string {
    return process.env.DOCKER_CONFIG || path.join(os.homedir(), ".docker");
}

/**
 * At start: in the Houtama container, keep Docker's config.json in the data
 * folder, so registry logins survive a new container. Left alone when
 * DOCKER_CONFIG is set, when /root/.docker/config.json exists (mounted, as
 * the compose example used to suggest), and outside a container.
 * @param dataDir Houtama's data folder
 */
export function initDockerConfig(dataDir: string) {
    if (process.env.DOCKER_CONFIG) {
        log.info("registries", `Docker config: ${process.env.DOCKER_CONFIG} (DOCKER_CONFIG)`);
        return;
    }
    const inContainer = fs.existsSync("/.dockerenv");
    const home = path.join(os.homedir(), ".docker");
    if (!inContainer || fs.existsSync(path.join(home, "config.json"))) {
        log.info("registries", `Docker config: ${home}`);
        return;
    }
    const dir = path.resolve(dataDir, "docker");
    fs.mkdirSync(dir, {
        recursive: true,
        mode: 0o700,
    });
    process.env.DOCKER_CONFIG = dir;
    log.info("registries", `Docker config: ${dir}`);
}

/**
 * Registry host as Houtama shows it, from a config.json key or user input
 * @param key e.g. https://index.docker.io/v1/, https://ghcr.io, ghcr.io
 * @returns e.g. docker.io, ghcr.io
 */
export function normalizeServer(key: string): string {
    let server = key.trim().toLowerCase().replace(/^https?:\/\//, "");
    server = server.replace(/\/.*$/, "");
    if (server === "index.docker.io" || server === "registry-1.docker.io" || server === "registry.hub.docker.com" || server === "hub.docker.com") {
        return "docker.io";
    }
    return server;
}

/**
 * Check a registry host from the login form
 * @param server Input
 * @returns The host, normalized
 * @throws ValidationError when it isn't a host with an optional port
 */
export function validateServer(server: unknown): string {
    if (typeof server !== "string") {
        throw new ValidationError("Registry must be a string");
    }
    const host = normalizeServer(server);
    if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/.test(host)) {
        throw new ValidationError("registryInvalidServer");
    }
    return host;
}

/**
 * Read config.json
 * @returns Its content, empty when there is none
 */
function readDockerConfig(): DockerConfig {
    try {
        const raw = fs.readFileSync(path.join(dockerConfigDir(), "config.json"), "utf-8");
        const config = JSON.parse(raw);
        return config && typeof config === "object" ? config : {};
    } catch (e) {
        return {};
    }
}

/**
 * Run a program, with input on stdin
 * @param cmd Program
 * @param args Arguments
 * @param input Text for stdin
 * @returns stdout and stderr
 * @throws When it exits with an error or doesn't finish in time
 */
function run(cmd: string, args: string[], input = ""): Promise<{ stdout: string; stderr: string }> {
    return new Promise((resolve, reject) => {
        const child = spawn(cmd, args, {
            stdio: [ "pipe", "pipe", "pipe" ],
        });
        let stdout = "";
        let stderr = "";
        const timer = setTimeout(() => {
            child.kill();
            reject(new Error(`${cmd} did not finish in time`));
        }, 60_000);
        child.stdout.on("data", (data) => {
            stdout += data;
        });
        child.stderr.on("data", (data) => {
            stderr += data;
        });
        child.on("error", (e) => {
            clearTimeout(timer);
            reject(e);
        });
        child.on("close", (code) => {
            clearTimeout(timer);
            if (code === 0) {
                resolve({
                    stdout,
                    stderr,
                });
            } else {
                reject(new Error((stderr || stdout).trim() || `${cmd} exited with ${code}`));
            }
        });
        child.stdin.on("error", () => { /* the program may exit before reading */ });
        child.stdin.end(input);
    });
}

/**
 * Decode the "auth" field of config.json (base64 of user:password)
 * @param auth Field value
 * @returns User and password, or undefined
 */
function decodeAuth(auth: string | undefined): RegistryCredentials | undefined {
    if (!auth) {
        return undefined;
    }
    const text = Buffer.from(auth, "base64").toString("utf-8");
    const colon = text.indexOf(":");
    if (colon < 1) {
        return undefined;
    }
    return {
        username: text.slice(0, colon),
        password: text.slice(colon + 1),
    };
}

/**
 * User names a credential helper knows, by registry
 * @param helper Helper name (docker-credential-<helper>)
 * @returns Map of registry to user name; empty when the helper can't be asked
 */
async function helperUsers(helper: string): Promise<Map<string, string>> {
    const users = new Map<string, string>();
    try {
        const { stdout } = await run(`docker-credential-${helper}`, [ "list" ]);
        for (const [ key, user ] of Object.entries(JSON.parse(stdout) as Record<string, string>)) {
            users.set(normalizeServer(key), user);
        }
    } catch (e) {
        log.debug("registries", `docker-credential-${helper} list: ${e instanceof Error ? e.message : e}`);
    }
    return users;
}

/**
 * The registries this host is logged in to
 * @returns Logins, sorted by registry
 */
export async function listRegistries(): Promise<RegistryLogin[]> {
    const config = readDockerConfig();
    const logins = new Map<string, RegistryLogin>();
    const helpers = new Map<string, Map<string, string>>();
    const usersOf = async (helper: string) => {
        if (!helpers.has(helper)) {
            helpers.set(helper, await helperUsers(helper));
        }
        return helpers.get(helper)!;
    };

    for (const [ key, entry ] of Object.entries(config.auths ?? {})) {
        const server = normalizeServer(key);
        const creds = decodeAuth(entry?.auth);
        const helper = config.credHelpers?.[server] ?? config.credHelpers?.[key];
        if (creds || entry?.username || entry?.identitytoken) {
            logins.set(server, {
                server,
                username: creds?.username ?? entry?.username,
                store: "file",
            });
        } else if (helper || config.credsStore) {
            const name = (helper ?? config.credsStore)!;
            logins.set(server, {
                server,
                username: (await usersOf(name)).get(server),
                store: "helper",
                helper: name,
            });
        }
    }
    for (const [ key, helper ] of Object.entries(config.credHelpers ?? {})) {
        const server = normalizeServer(key);
        if (!logins.has(server)) {
            const username = (await usersOf(helper)).get(server);
            if (username) {
                logins.set(server, {
                    server,
                    username,
                    store: "helper",
                    helper,
                });
            }
        }
    }
    return [ ...logins.values() ].sort((a, b) => a.server.localeCompare(b.server));
}

/**
 * The login for a registry, for the update check and the scanner
 * @param registry Registry host, docker.io for Docker Hub
 * @returns User and password or token, or undefined when not logged in
 */
export async function registryCredentials(registry: string): Promise<RegistryCredentials | undefined> {
    const server = normalizeServer(registry);
    const config = readDockerConfig();
    let entryKey: string | undefined;
    for (const key of Object.keys(config.auths ?? {})) {
        if (normalizeServer(key) === server) {
            entryKey = key;
            break;
        }
    }
    const entry = entryKey ? config.auths?.[entryKey] : undefined;
    const fromFile = decodeAuth(entry?.auth) ?? (entry?.username && entry?.password ? {
        username: entry.username,
        password: entry.password,
    } : undefined);
    if (fromFile) {
        return fromFile;
    }

    let helper: string | undefined;
    for (const [ key, name ] of Object.entries(config.credHelpers ?? {})) {
        if (normalizeServer(key) === server) {
            helper = name;
        }
    }
    helper ??= config.credsStore;
    if (!helper) {
        return undefined;
    }
    const lookup = server === "docker.io" ? DOCKER_HUB_KEY : (entryKey ?? server);
    try {
        const { stdout } = await run(`docker-credential-${helper}`, [ "get" ], lookup);
        const res = JSON.parse(stdout) as { Username?: string; Secret?: string };
        if (res.Username && res.Secret) {
            return {
                username: res.Username,
                password: res.Secret,
            };
        }
    } catch (e) {
        log.debug("registries", `docker-credential-${helper} get ${server}: ${e instanceof Error ? e.message : e}`);
    }
    return undefined;
}

/**
 * Log in to a registry with `docker login`; Docker checks the login first
 * @param server Registry host
 * @param username User name
 * @param password Password or access token
 */
export async function loginRegistry(server: unknown, username: unknown, password: unknown) {
    const host = validateServer(server);
    if (typeof username !== "string" || username.trim() === "" || /[\s:]/.test(username.trim())) {
        throw new ValidationError("registryInvalidUser");
    }
    if (typeof password !== "string" || password === "" || /[\r\n]/.test(password)) {
        throw new ValidationError("registryInvalidPassword");
    }
    try {
        await run("docker", [ "login", "--username", username.trim(), "--password-stdin", host ], password);
    } catch (e) {
        throw new Error(loginError(e instanceof Error ? e.message : String(e)));
    }
    log.info("registries", `Logged in to ${host} as ${username.trim()}`);
}

/**
 * Log out of a registry with `docker logout`
 * @param server Registry host
 */
export async function logoutRegistry(server: unknown) {
    const host = validateServer(server);
    await run("docker", [ "logout", host ]);
    log.info("registries", `Logged out of ${host}`);
}

/**
 * The useful part of docker login's error output
 * @param output stderr
 * @returns One line
 */
function loginError(output: string): string {
    const lines = output.split("\n").map(line => line.trim()).filter(line => line && !/^WARNING|^Configure a credential helper|^https:\/\/docs\.docker/i.test(line));
    const line = lines.find(item => /^Error/i.test(item)) ?? lines[lines.length - 1] ?? output;
    return line.replace(/^Error( response from daemon)?:\s*/i, "");
}

/**
 * Base URL of a registry's API. Registries on this machine are often plain HTTP.
 * @param registry Registry host
 * @returns URL without a trailing slash
 */
export function registryBase(registry: string): string {
    if (registry === "docker.io") {
        return "https://registry-1.docker.io";
    }
    const host = registry.split(":")[0];
    const local = host === "localhost" || host === "127.0.0.1";
    return (local ? "http://" : "https://") + registry;
}

/**
 * Parse a WWW-Authenticate header: Bearer realm="...",service="...",scope="..." or Basic realm="..."
 * @param header Header value
 * @returns Scheme (lower case) and parameters, or undefined
 */
export function parseAuthHeader(header: string | null): { scheme: string; params: Record<string, string> } | undefined {
    const match = header?.match(/^(\w+)\s*(.*)$/s);
    if (!match) {
        return undefined;
    }
    const params: Record<string, string> = {};
    for (const param of match[2].matchAll(/(\w+)="([^"]*)"/g)) {
        params[param[1].toLowerCase()] = param[2];
    }
    return {
        scheme: match[1].toLowerCase(),
        params,
    };
}

/**
 * Basic authorization header value
 * @param creds User and password
 * @returns "Basic ..."
 */
export function basicAuth(creds: RegistryCredentials): string {
    return "Basic " + Buffer.from(`${creds.username}:${creds.password}`).toString("base64");
}

/**
 * Answer a registry's 401: get a token for the scope (Bearer), or send the
 * login itself (Basic)
 * @param header The WWW-Authenticate header of the 401
 * @param scope Scope to ask a token for, e.g. repository:library/nginx:pull; none for /v2/
 * @param creds Login, or undefined for anonymous access
 * @param fetchFn fetch, replaceable in tests
 * @returns The Authorization header to send again
 * @throws When the registry wants a login that isn't there, or refuses it
 */
export async function authorize(header: string | null, scope: string | undefined, creds: RegistryCredentials | undefined, fetchFn: typeof fetch = fetch): Promise<string> {
    const challenge = parseAuthHeader(header);
    if (challenge?.scheme === "basic") {
        if (!creds) {
            throw new RegistryLoginError("the registry wants a login");
        }
        return basicAuth(creds);
    }
    if (challenge?.scheme !== "bearer" || !challenge.params.realm) {
        throw new RegistryLoginError("the registry wants a login");
    }
    const tokenUrl = new URL(challenge.params.realm);
    if (challenge.params.service) {
        tokenUrl.searchParams.set("service", challenge.params.service);
    }
    const tokenScope = scope ?? challenge.params.scope;
    if (tokenScope) {
        tokenUrl.searchParams.set("scope", tokenScope);
    }
    const tokenRes = await fetchFn(tokenUrl, {
        headers: creds ? { Authorization: basicAuth(creds) } : {},
        signal: AbortSignal.timeout(TIMEOUT),
    });
    if (tokenRes.status === 401 || tokenRes.status === 403) {
        throw new RegistryLoginError(creds ? "the registry refused the login" : `no anonymous access (${tokenRes.status})`);
    }
    if (!tokenRes.ok) {
        throw new Error(`the registry's token service answered ${tokenRes.status}`);
    }
    const body = await tokenRes.json() as { token?: string; access_token?: string };
    const token = body.token ?? body.access_token;
    if (!token) {
        throw new Error("no token from the registry");
    }
    return `Bearer ${token}`;
}

/** The registry wants a login, or refused the one it got */
export class RegistryLoginError extends Error {
}

/**
 * Check the stored login of a registry against its API (GET /v2/)
 * @param server Registry host
 * @param fetchFn fetch, replaceable in tests
 * @returns ok, or the reason it failed
 */
export async function testRegistry(server: unknown, fetchFn: typeof fetch = fetch): Promise<{ ok: boolean; msg?: string }> {
    const host = validateServer(server);
    const creds = await registryCredentials(host);
    if (!creds) {
        return {
            ok: false,
            msg: "registryNoLogin",
        };
    }
    const url = `${registryBase(host)}/v2/`;
    try {
        let res = await fetchFn(url, {
            signal: AbortSignal.timeout(TIMEOUT),
        });
        if (res.status === 401) {
            const authorization = await authorize(res.headers.get("www-authenticate"), undefined, creds, fetchFn);
            res = await fetchFn(url, {
                headers: { Authorization: authorization },
                signal: AbortSignal.timeout(TIMEOUT),
            });
        }
        if (res.status === 401 || res.status === 403) {
            return {
                ok: false,
                msg: "the registry refused the login",
            };
        }
        if (!res.ok) {
            return {
                ok: false,
                msg: `the registry answered ${res.status}`,
            };
        }
        return { ok: true };
    } catch (e) {
        return {
            ok: false,
            msg: e instanceof Error ? e.message : String(e),
        };
    }
}
