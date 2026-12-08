/**
 * Shared state of the settings page (pages/Settings.vue): the settings
 * object and how to save it. The sub-pages (General, Security, ...) are
 * rendered through <router-view> and read it with
 * `inject: { settingsContext: { from: SETTINGS_CONTEXT } }`.
 */
import type { InjectionKey } from "vue";

export interface SettingsContext {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    readonly settings: Record<string, any>;
    readonly settingsLoaded: boolean;
    /** Save all settings; `currentPassword` is only needed to disable auth */
    saveSettings(callback?: () => void, currentPassword?: string): void;
    /**
     * Save one setting at once (switches, choices), with a short "Saved"
     * toast; on failure the old value comes back
     * @returns Whether it was saved
     */
    saveSetting(key: string, value: boolean | number | string): Promise<boolean>;
}

export const SETTINGS_CONTEXT: InjectionKey<SettingsContext> = Symbol("dk-settings-context");

/** The settings pages, in menu order, by group */
export const SETTINGS_PAGES = [
    { group: "settingsGroupPreferences",
        pages: [
            { key: "general",
                title: "general",
                icon: "sliders",
                desc: "settingsGeneralDesc" },
            { key: "security",
                title: "Security",
                icon: "key",
                desc: "settingsSecurityDesc" },
        ] },
    { group: "settingsGroupServer",
        pages: [
            { key: "hosts",
                title: "hostsAndAgents",
                icon: "server",
                desc: "settingsHostsDesc" },
            { key: "git",
                title: "gitRepositories",
                icon: "code-branch",
                desc: "gitIntro" },
            { key: "templates",
                title: "templateCatalogs",
                icon: "shapes",
                desc: "settingsTemplatesDesc" },
            { key: "jobs",
                title: "scheduledJobs",
                icon: "clock-rotate-left",
                desc: "settingsJobsDesc" },
            { key: "registries",
                title: "registries",
                icon: "warehouse",
                desc: "settingsRegistriesDesc" },
            { key: "imageUpdates",
                title: "imageUpdateChecks",
                icon: "cloud-arrow-down",
                desc: "settingsImageUpdatesDesc" },
            { key: "scans",
                title: "vulnerabilityScans",
                icon: "shield-halved",
                desc: "settingsScansDesc" },
            { key: "signatures",
                title: "imageSignatures",
                icon: "certificate",
                desc: "settingsSignaturesDesc" },
            { key: "enforcement",
                title: "enforcement",
                icon: "lock",
                desc: "settingsEnforcementDesc" },
            { key: "globalEnv",
                title: "GlobalEnv",
                icon: "file-lines",
                desc: "settingsGlobalEnvDesc" },
        ] },
    { group: "",
        pages: [
            { key: "about",
                title: "About",
                icon: "circle-info",
                desc: "" },
        ] },
] as const;
