<template>
    <h4 v-if="!section" class="mb-3">{{ ctx.stack.composeFileName }}</h4>

    <!-- YAML editor -->
    <div v-if="section !== 'env'" class="shadow-box mb-3 editor-box" :class="{'edit-mode' : ctx.isEditMode}">
        <code-mirror
            v-model="ctx.stack.composeYAML"
            :extensions="extensions"
            minimal
            wrap="true"
            :dark="$root.isDark"
            tab="true"
            :disabled="!ctx.isEditMode"
            :readonly="!ctx.isEditMode"
            :hasFocus="ctx.editorFocus"
            @change="ctx.yamlCodeChange"
        />
    </div>
    <div v-if="ctx.isEditMode && section !== 'env'" class="mb-3">
        {{ ctx.yamlError }}
    </div>

    <!-- ENV editor: with the YAML while editing, or on its own tab -->
    <div v-if="section === 'env' || (!section && ctx.isEditMode)">
        <h4 v-if="!section" class="mb-3">.env</h4>
        <div class="shadow-box mb-3 editor-box" :class="{'edit-mode' : ctx.isEditMode}">
            <code-mirror
                v-model="ctx.stack.composeENV"
                :extensions="extensionsEnv"
                minimal
                wrap="true"
                :dark="$root.isDark"
                tab="true"
                :disabled="!ctx.isEditMode"
                :readonly="!ctx.isEditMode"
                :hasFocus="ctx.editorFocus"
                @change="ctx.yamlCodeChange"
            />
        </div>
    </div>
</template>

<script setup lang="ts">
/**
 * compose.yaml and .env code editors. Editor focus is written to the stack
 * context: while an editor has focus the YAML is the source of truth,
 * otherwise the form is.
 *
 * Without `section`, both with headings (edit mode); with it, only that
 * file, for its tab.
 */
import CodeMirror from "vue-codemirror6";
import { yaml } from "@codemirror/lang-yaml";
import { python } from "@codemirror/lang-python";
import { editorTheme } from "../../editorTheme";
import { lineNumbers, EditorView } from "@codemirror/view";
import type { EditorState } from "@codemirror/state";
import { useStackContext } from "./context";

defineProps<{
    section?: "compose" | "env";
}>();

const ctx = useStackContext();

const focusEffectHandler = (state: EditorState, focusing: boolean) => {
    ctx.editorFocus = focusing;
    return null;
};

const extensions = [
    editorTheme,
    yaml(),
    lineNumbers(),
    EditorView.focusChangeEffect.of(focusEffectHandler),
];

const extensionsEnv = [
    editorTheme,
    python(),
    lineNumbers(),
    EditorView.focusChangeEffect.of(focusEffectHandler),
];
</script>
