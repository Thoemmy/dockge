/**
 * Stacks loaded from Git (backend/git-sync.ts): types and small helpers
 */

export interface GitRepo {
    id: number;
    url: string;
    branch: string;
    hasToken: boolean;
    headCommit: string | null;
    fetchedAt: string | null;
    error: string | null;
    /** Checked for new commits every so many minutes */
    fetchMinutes: number;
    stacks: string[];
}

/** The check intervals a repository can have, in minutes */
export const FETCH_CHOICES = [ 1, 5, 15, 60 ];

export interface GitCommit {
    oid: string;
    message: string;
    author: string;
    date: string;
}

export interface StackGitStatus {
    repoId: number;
    url: string;
    branch: string;
    path: string;
    syncedCommit: string | null;
    syncedAt: string | null;
    headCommit: string | null;
    fetchedAt: string | null;
    error: string | null;
    behind: boolean;
    drift: boolean;
    newCommits: GitCommit[];
    changedFiles: string[];
    autoDeploy: boolean;
    backupFirst: boolean;
    lastAuto: AutoResult | null;
    /** Git's folder has a .env.example */
    envExample: boolean;
    /** Variables .env.example lists that neither .env nor global.env sets */
    envMissing: string[];
}

/** What the last auto-deploy did, or why it waits */
export interface AutoResult {
    at: string;
    commit: string;
    result: "deployed" | "synced" | "waiting" | "failed";
    /** waiting: "drift" or "env"; failed: the error */
    reason?: string;
    missing?: string[];
}

/** What the stack list carries per stack */
export interface GitSummary {
    behind: boolean;
    drift: boolean;
    error: boolean;
    /** Auto-deploy is on */
    auto?: boolean;
}

export interface GitFolder {
    path: string;
    name: string;
    exists: boolean;
    linkedAs: string | null;
}

export interface GitFileDiff {
    path: string;
    local: string | null;
    git: string | null;
    binary: boolean;
}

/** synced, behind (new commits), drift (local changes), both, error */
export type GitState = "synced" | "behind" | "drift" | "both" | "error";

/**
 * One word for a stack's state against Git
 * @param summary behind/drift/error
 * @returns State
 */
export function gitState(summary: GitSummary | StackGitStatus): GitState {
    const error = typeof summary.error === "string" ? !!summary.error : summary.error;
    if (error) {
        return "error";
    }
    if (summary.behind && summary.drift) {
        return "both";
    }
    if (summary.behind) {
        return "behind";
    }
    return summary.drift ? "drift" : "synced";
}

/**
 * Short name of a repository: owner/repo for GitHub-like URLs
 * @param url Repository URL
 * @returns Name
 */
export function repoName(url: string): string {
    try {
        const parsed = new URL(url);
        return parsed.pathname.replace(/^\/+|\/+$/g, "").replace(/\.git$/, "") || parsed.host;
    } catch (e) {
        return url;
    }
}

/**
 * Link to a commit on the repository's web page (GitHub, Gitea and GitLab understand /commit/<id>)
 * @param url Repository URL
 * @param oid Commit
 * @returns Link
 */
export function commitLink(url: string, oid: string): string {
    return `${url.replace(/\.git$/, "")}/commit/${oid}`;
}

/**
 * First line of a commit message
 * @param message Message
 * @returns Subject
 */
export function subject(message: string): string {
    return message.split("\n")[0];
}
