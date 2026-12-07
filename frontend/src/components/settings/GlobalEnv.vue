<template>
    <SettingsCard :title="$t('GlobalEnv')" :description="$t('globalEnvCardDesc')">
        <form class="global-env" autocomplete="off" @submit.prevent="saveGeneral">
            <p v-if="!settingsLoaded" class="global-env__loading">{{ $t("loading") }}</p>
            <div v-else class="editor-box edit-mode global-env__editor">
                <code-mirror
                    ref="editor"
                    v-model="settings.globalENV"
                    :extensions="extensionsEnv"
                    minimal
                    wrap="true"
                    :dark="$root.isDark"
                    tab="true"
                    :hasFocus="editorFocus"
                    @change="onChange"
                />
            </div>
            <div class="global-env__actions">
                <DkButton type="submit" variant="primary" :disabled="!settingsLoaded">{{ $t("Save") }}</DkButton>
            </div>
        </form>
    </SettingsCard>
</template>

<script>
import { SETTINGS_CONTEXT } from "./context";
import SettingsCard from "./SettingsCard.vue";
import DkButton from "../ui/DkButton.vue";
import CodeMirror from "vue-codemirror6";
import { python } from "@codemirror/lang-python"; // good enough for .env key=value highlighting
import { editorTheme } from "../../editorTheme";
import { lineNumbers, EditorView } from "@codemirror/view";
import { ref } from "vue";

export default {
    name: "GlobalEnv",
    components: {
        CodeMirror,
        SettingsCard,
        DkButton,
    },
    inject: {
        settingsContext: { from: SETTINGS_CONTEXT },
    },

    setup() {
        const editorFocus = ref(false);

        const focusEffectHandler = (state, focusing) => {
            editorFocus.value = focusing;
            return null;
        };

        const extensionsEnv = [
            editorTheme,
            python(),
            lineNumbers(),
            EditorView.focusChangeEffect.of(focusEffectHandler),
        ];

        return { editorFocus,
            extensionsEnv };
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

    methods: {
        /** Save the settings */
        saveGeneral() {
            this.saveSettings();
        },

        onChange() {
            // hook for future live validation if desired
        },
    },
};
</script>

<style scoped lang="scss">
.global-env {
    padding: var(--dk-space-4) 0;
}

.global-env__loading {
    margin: 0;
    color: var(--dk-color-text-muted);
}

.global-env__editor {
    overflow: hidden;
    border: 1px solid var(--dk-color-border);
    border-radius: var(--dk-radius-sm);
}

.editor-box.edit-mode {
    background-color: var(--dk-color-code-bg-raised) !important;
}

.global-env__actions {
    display: flex;
    justify-content: flex-end;
    margin-top: var(--dk-space-3);
}
</style>
