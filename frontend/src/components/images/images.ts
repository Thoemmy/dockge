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
