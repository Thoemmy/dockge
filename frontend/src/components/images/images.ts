/** Images of a host as the agent event imageList returns them (backend/images.ts) */

export interface ImageUser {
    container: string;
    /** Compose project, "" for containers not made by compose */
    project: string;
    service: string;
    running: boolean;
}

export interface ImageInfo {
    /** sha256:… */
    id: string;
    /** repo:tag names; empty for a dangling image */
    tags: string[];
    repository: string;
    sizeBytes: number;
    /** ISO time */
    createdAt: string;
    users: ImageUser[];
    dangling: boolean;
    /** The update checker found a newer image for one of its tags */
    update: boolean;
}

/**
 * The name an image goes by: its first tag, or its short ID
 * @param image Image
 * @returns Name
 */
export function displayName(image: ImageInfo): string {
    return image.tags[0] ?? shortId(image.id);
}

/**
 * The 12 characters docker shows of an image ID
 * @param id sha256:…
 * @returns Short ID
 */
export function shortId(id: string): string {
    return id.replace("sha256:", "").slice(0, 12);
}

/**
 * Link to an image's page
 * @param id Image ID
 * @param endpoint Host, "" for this one
 * @param tab Tab to open
 * @returns Route
 */
export function imageLink(id: string, endpoint: string, tab?: string): { path: string; query: Record<string, string> } {
    const query: Record<string, string> = {};
    if (endpoint) {
        query.host = endpoint;
    }
    if (tab) {
        query.tab = tab;
    }
    return { path: `/images/${encodeURIComponent(id)}`,
        query };
}

/** One layer of an image (backend/images.ts) */
export interface ImageLayer {
    id: string;
    createdBy: string;
    createdAt: string;
    sizeBytes: number;
    comment: string;
    /** DiffID of the file layer this step made, "" when none or unknown */
    diffId: string;
}

/** Everything about one image, as the agent event imageDetails returns it */
export interface ImageDetails {
    id: string;
    tags: string[];
    digests: string[];
    createdAt: string;
    architecture: string;
    os: string;
    variant: string;
    sizeBytes: number;
    author: string;
    entrypoint: string[];
    cmd: string[];
    workingDir: string;
    user: string;
    env: string[];
    ports: string[];
    volumes: string[];
    labels: Record<string, string>;
    layers: ImageLayer[];
    layerCount: number;
    users: ImageUser[];
    update: boolean;
}
