/** Image update results of one host (backend/image-updates.ts) */
export interface StackImage {
    service: string;
    image: string;
    status: "update" | "current" | "unknown" | "error";
    reason?: string;
}

export interface ImageUpdateReport {
    checkedAt: string | null;
    checking: boolean;
    stacks: Record<string, StackImage[]>;
}

/** A stack and its images, with the host it is on */
export interface StackImages {
    endpoint: string;
    stack: string;
    images: StackImage[];
}

/**
 * The stacks of some reports, flattened
 * @param reports Report per endpoint
 * @returns Stacks with their images
 */
export function allStackImages(reports: Record<string, ImageUpdateReport>): StackImages[] {
    return Object.entries(reports).flatMap(([ endpoint, report ]) => Object.entries(report.stacks).map(([ stack, images ]) => ({
        endpoint,
        stack,
        images,
    })));
}
