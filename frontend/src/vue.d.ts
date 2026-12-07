import "vue";

declare module "vue" {
    interface ComponentCustomProperties {
        isMobile: boolean;
        agentCount: number;
        isFrontendBackendVersionMatched: boolean;
        frontendVersion: string;
    }
}
