/** Volumes of a host as the agent event volumeList returns them (backend/volumes.ts) */
import { shortDuration } from "../stack/stackDetails";

export interface MountUser {
    container: string;
    /** Compose project, "" for containers not made by compose */
    project: string;
    service: string;
    running: boolean;
    /** Path inside the container */
    destination: string;
    readOnly: boolean;
}

/** mounted: a running container uses it; idle: only stopped ones; unused: none */
export type MountStatus = "mounted" | "idle" | "unused";

export interface VolumeInfo {
    name: string;
    driver: string;
    /** Folder of the volume on the host */
    mountpoint: string;
    scope: string;
    labels: Record<string, string>;
    options: Record<string, string>;
    createdAt: string;
    /** Bytes; -1 when docker doesn't report it */
    sizeBytes: number;
    /** Compose project, "" when none */
    project: string;
    users: MountUser[];
    status: MountStatus;
    anonymous: boolean;
    /** "Remove unused" takes it: anonymous, or from a stack whose folder is gone */
    prunable: boolean;
    backups: number;
    lastBackup: string | null;
}

export interface BindMount {
    source: string;
    users: MountUser[];
    status: MountStatus;
}

export interface VolumeBackup {
    id: string;
    volume: string;
    createdAt: string;
    sizeBytes: number;
    /** manual, before-update, before-deploy, before-restore, uploaded */
    reason: string;
    stack?: string;
    /** Uploaded: the file's name on the uploader's computer */
    fileName?: string;
    /** The last restore test */
    test?: BackupTest;
}

/** A restore test: the backup unpacked into a throwaway volume and compared (backend/backup-overview.ts) */
export interface BackupTest {
    at: string;
    ok: boolean;
    files: number;
    bytes: number;
    expectedFiles: number;
    expectedBytes: number;
    sizeChecked: boolean;
    error?: string;
}

/**
 * Address of a backup download or upload (backend/backup-transfer.ts)
 * @param kind download or upload
 * @param ticket Ticket from the agent
 * @param endpoint Agent; "" for this host
 * @param fileName For an upload: the file's name
 * @returns URL
 */
export function backupTransferURL(kind: "download" | "upload", ticket: string, endpoint: string, fileName?: string, area = "volume-backups"): string {
    // Same server as the socket (in development the backend runs on :5001)
    const dev = process.env.NODE_ENV === "development" || localStorage.dev === "dev";
    const base = dev ? `${location.protocol}//${location.hostname}:5001` : "";
    const query = new URLSearchParams();
    if (endpoint) {
        query.set("endpoint", endpoint);
    }
    if (fileName) {
        query.set("name", fileName);
    }
    const text = query.toString();
    return `${base}/api/${area}/${kind}/${encodeURIComponent(ticket)}${text ? "?" + text : ""}`;
}

/**
 * Address of a download or upload of files inside a volume (backend/volume-files.ts)
 * @param kind download or upload
 * @param ticket Ticket from the agent
 * @param endpoint Agent; "" for this host
 * @param fileName For an upload: the file's name
 * @returns URL
 */
export function volumeFileURL(kind: "download" | "upload", ticket: string, endpoint: string, fileName?: string): string {
    return backupTransferURL(kind, ticket, endpoint, fileName, "volume-files");
}

/**
 * Link to a volume's page
 * @param name Volume
 * @param endpoint Host
 * @param tab Tab to open
 * @returns Route
 */
export function volumeLink(name: string, endpoint: string, tab?: "files" | "backups") {
    return {
        path: `/volumes/${encodeURIComponent(name)}`,
        query: { ...(endpoint ? { host: endpoint } : {}),
            ...(tab ? { tab } : {}) },
    };
}

/** A file or folder inside a volume (backend/volume-files.ts) */
export interface VolumeFileEntry {
    name: string;
    path: string;
    type: "dir" | "file" | "link";
    sizeBytes: number;
    modifiedAt: string;
}

export interface VolumeFileContent {
    path: string;
    sizeBytes: number;
    binary: boolean;
    tooLarge: boolean;
    content: string;
}

/**
 * How long ago a time was: "3 h 20 min"
 * @param iso ISO time
 * @returns Text, "" for no time
 */
export function ago(iso: string | null | undefined): string {
    if (!iso) {
        return "";
    }
    return shortDuration(Date.now() - new Date(iso).getTime());
}

/**
 * Link to a stack's page
 * @param project Stack name
 * @param endpoint Host
 * @returns Route path
 */
export function stackLink(project: string, endpoint: string): string {
    return `/compose/${project}${endpoint ? "/" + endpoint : ""}`;
}
