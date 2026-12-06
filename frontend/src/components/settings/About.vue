<template>
    <div class="d-flex justify-content-center align-items-center">
        <div class="logo d-flex flex-column justify-content-center align-items-center">
            <object class="my-4" width="200" height="200" data="/icon.svg" />
            <div class="fs-4 fw-bold">Houtama</div>
            <i18n-t keypath="basedOnDockge" tag="div" class="about__credit">
                <a href="https://github.com/louislam/dockge" target="_blank" rel="noopener">Dockge</a>
            </i18n-t>
            <div>{{ $t("Version") }}: {{ $root.info.version }}</div>
            <div class="frontend-version">{{ $t("Frontend Version") }}: {{ $root.frontendVersion }}</div>

            <div v-if="!$root.isFrontendBackendVersionMatched" class="alert alert-warning mt-4" role="alert">
                ⚠️ {{ $t("Frontend Version do not match backend version!") }}
            </div>

            <div class="my-3 update-link"><a href="https://github.com/Thoemmy/houtama/releases" target="_blank" rel="noopener">{{ $t("Check Update On GitHub") }}</a></div>

            <div class="mt-1">
                <div class="form-check">
                    <label><input v-model="settings.checkUpdate" type="checkbox" @change="saveSettings()" /> {{ $t("Show update if available") }}</label>
                </div>

                <div class="form-check">
                    <label><input v-model="settings.checkBeta" type="checkbox" :disabled="!settings.checkUpdate" @change="saveSettings()" /> {{ $t("Also check beta release") }}</label>
                </div>
            </div>
        </div>
    </div>
</template>

<script>
import { SETTINGS_CONTEXT } from "./context";
export default {
    inject: {
        settingsContext: { from: SETTINGS_CONTEXT },
    },
    computed: {
        settings() {
            return this.settingsContext.settings;
        },
        saveSettings() {
            return this.settingsContext.saveSettings;
        },
        settingsLoaded() {
            return this.settingsContext.settingsLoaded;
        },
    },

    watch: {

    }
};
</script>

<style lang="scss" scoped>
.about__credit {
    margin-bottom: var(--dk-space-2);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
}

.logo {
    margin: 4em 1em;
}

.update-link {
    font-size: 0.8em;
}

.frontend-version {
    font-size: 0.9em;
    color: var(--dk-color-text-subtle);
}

</style>
