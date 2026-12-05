/** One item of "Needs attention" on the home dashboard */
export interface AttentionItem {
    key: string;
    /** The stack it is about ("endpoint/name"), for counting stacks that need attention */
    stack?: string;
    /** Sets the icon and its colour */
    kind: "exited" | "unhealthy" | "degraded" | "updates" | "offline";
    title: string;
    detail: string;
    /** Button: a link, or an event the list emits */
    action?: {
        label: string;
        to?: string;
        event?: "review";
    };
}
