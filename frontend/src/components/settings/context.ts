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
    /** Save the settings; `currentPassword` is only needed to disable auth */
    saveSettings(callback?: () => void, currentPassword?: string): void;
}

export const SETTINGS_CONTEXT: InjectionKey<SettingsContext> = Symbol("dk-settings-context");
