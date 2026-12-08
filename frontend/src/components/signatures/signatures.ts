/** Image signatures as the agent reports them (backend/signatures.ts) */

export type SignatureStatus = "verified" | "signed" | "invalid" | "unsigned" | "local" | "error";

export interface SignatureSettings {
    enabled: boolean;
    afterUpdate: boolean;
    image: string;
}

export interface SignatureRule {
    id: string;
    /** registry/repository with *, e.g. ghcr.io/myorg/* */
    pattern: string;
    kind: "keyless" | "key";
    identity: string;
    issuer: string;
    publicKey: string;
    /** key rules, optional: keyless signer of the build provenance */
    provIdentity?: string;
    provIssuer?: string;
    note: string;
}

export interface ImageSignature {
    imageId: string;
    ref: string;
    digest: string;
    status: SignatureStatus;
    signer: string;
    issuer: string;
    rule: string;
    format: string;
    message: string;
    checkedAt: string;
    /** Build provenance, null when none was found */
    provenance: ImageProvenance | null;
}

/** Who built an image, from an SLSA provenance attestation */
export interface ImageProvenance {
    /** verified, present (no rule applies, not checked), invalid, error */
    status: "verified" | "present" | "unchecked" | "invalid" | "error";
    repository: string;
    workflow: string;
    ref: string;
    commit: string;
    runUrl: string;
    builder: string;
    message: string;
}

/**
 * A link to a commit, for GitHub repositories
 * @param repository Repository URL
 * @param commit Commit hash
 * @returns URL, or "" for other hosts
 */
export function commitUrl(repository: string, commit: string): string {
    return /^https:\/\/github\.com\/[^/]+\/[^/]+$/.test(repository) && /^[0-9a-f]{7,64}$/.test(commit) ? `${repository}/commit/${commit}` : "";
}

/**
 * Only http(s) links are shown as links
 * @param url URL from the attestation
 * @returns The URL, or "" when it isn't http(s)
 */
export function safeUrl(url: string): string {
    return /^https?:\/\//.test(url) ? url : "";
}

export interface SignatureCheckStatus {
    settings: SignatureSettings;
    rules: SignatureRule[];
    queued: string[];
    checking: string | null;
    lastRun: string | null;
}

/** Issuer of GitHub Actions' OIDC tokens */
export const GITHUB_ISSUER = "https://token.actions.githubusercontent.com";

/** How a status looks: icon and tone */
export const SIGNATURE_LOOK: Record<SignatureStatus | "rule" | "checking", { icon: string; tone: "good" | "info" | "bad" | "warn" | "muted" }> = {
    verified: { icon: "check-circle",
        tone: "good" },
    signed: { icon: "certificate",
        tone: "info" },
    invalid: { icon: "times-circle",
        tone: "bad" },
    // Not signed although a rule expects a signature
    rule: { icon: "times-circle",
        tone: "bad" },
    unsigned: { icon: "circle-exclamation",
        tone: "muted" },
    local: { icon: "hard-drive",
        tone: "muted" },
    error: { icon: "triangle-exclamation",
        tone: "warn" },
    checking: { icon: "spinner",
        tone: "muted" },
};

/**
 * The key of a signature's look and label: unsigned images a rule expects
 * to be signed are shown as a problem
 * @param sig Signature
 * @returns Key of SIGNATURE_LOOK and of the sigStatus_ strings
 */
export function signatureKey(sig: ImageSignature): SignatureStatus | "rule" {
    return sig.status === "unsigned" && sig.rule ? "rule" : sig.status;
}

/**
 * A rule's pattern written in full, as the agent matches it
 * @param pattern As typed
 * @returns registry/repository pattern
 */
export function fullPattern(pattern: string): string {
    const p = pattern.trim().toLowerCase().replace(/^(index\.)?docker\.io\//, "");
    const slash = p.indexOf("/");
    if (slash < 0) {
        return "docker.io/library/" + p;
    }
    const first = p.slice(0, slash);
    return first.includes(".") || first.includes(":") || first === "localhost" ? p : "docker.io/" + p;
}
