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
    createdAt: string;
    /** Bytes; -1 when docker doesn't report it */
    sizeBytes: number;
    /** Compose project, "" when none */
    project: string;
    users: MountUser[];
    status: MountStatus;
    anonymous: boolean;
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
}

/**
 * Address of a backup download or upload (backend/backup-transfer.ts)
 * @param kind download or upload
 * @param ticket Ticket from the agent
 * @param endpoint Agent; "" for this host
 * @param fileName For an upload: the file's name
 * @returns URL
 */
export function backupTransferURL(kind: "download" | "upload", ticket: string, endpoint: string, fileName?: string): string {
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
    return `${base}/api/volume-backups/${kind}/${encodeURIComponent(ticket)}${text ? "?" + text : ""}`;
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
