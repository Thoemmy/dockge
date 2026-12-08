/**
 * Enforcement on the client: when the server blocks a deploy, start or pull
 * because images fail the host's checks, its answer carries `blocked`. The
 * dialog (EnforcementDialog.vue, in the layout) shows why and offers to go
 * ahead anyway, which repeats the action with { force: true }.
 */
import { reactive } from "vue";

export interface BlockReason {
    kind: "signature" | "kev" | "unchecked";
    status?: string;
    rule?: string;
    message?: string;
    cves?: string[];
}

export interface BlockedImage {
    image: string;
    reasons: BlockReason[];
}

/** What a gated action is called in the dialog's button */
export type BlockedAction = "deploy" | "start" | "restart" | "update" | "pull";

export const enforcementState = reactive({
    open: false,
    blocked: [] as BlockedImage[],
    action: "deploy" as BlockedAction,
    retry: null as null | (() => void),
});

/**
 * Open the dialog when an answer says images were blocked
 * @param res The server's answer
 * @param action What was asked, for the button
 * @param retry Repeat the action, with force
 * @returns Whether it was blocked (the caller then shows no error toast)
 */
export function handleBlocked(res: unknown, action: BlockedAction, retry: () => void): boolean {
    const answer = res as { ok?: boolean; blocked?: unknown } | null;
    if (!answer || answer.ok || !Array.isArray(answer.blocked)) {
        return false;
    }
    enforcementState.blocked = answer.blocked as BlockedImage[];
    enforcementState.action = action;
    enforcementState.retry = retry;
    enforcementState.open = true;
    return true;
}
