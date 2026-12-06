/** The Files tab's data, as the agent event stackFiles returns it (backend/stack-files.ts) */
import type { MountUser } from "../volumes/volumes";

export interface ComposeMount {
    service: string;
    source: string;
    target: string;
    readOnly: boolean;
}

export interface FileEntry {
    name: string;
    /** Relative to the listed root, with / */
    path: string;
    type: "dir" | "file" | "link";
    /** -1 when unknown */
    sizeBytes: number;
    modifiedAt: string;
    mounts: ComposeMount[];
    containsMounts: boolean;
    /** compose, env, build, env_file, configs, secrets; "" when not used */
    used: string;
    mountedBy: MountUser[];
    leftover: boolean;
    deletable: boolean;
}

export interface ExternalMount extends ComposeMount {
    visible: boolean;
    type: "dir" | "file" | "missing";
}

/** A named volume of the stack */
export interface StackVolume {
    key: string;
    name: string;
    external: boolean;
    /** Docker has it; false until the stack is deployed */
    exists: boolean;
    sizeBytes: number;
    status: "mounted" | "idle" | "unused" | "missing";
    backups: number;
    lastBackup: string | null;
    mounts: { service: string; target: string; readOnly: boolean }[];
}

export interface FolderState {
    loading: boolean;
    entries: FileEntry[] | null;
    error: string;
    root: string;
}

export interface TreeRow {
    key: string;
    entry: FileEntry;
    depth: number;
    expanded: boolean;
}
