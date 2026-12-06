<template>
    <!-- compose.yaml -->
    <section class="stack-file" aria-labelledby="stack-file-compose">
        <h2 id="stack-file-compose" class="stack-file__name">{{ ctx.stack.composeFileName || "compose.yaml" }}</h2>
        <div class="shadow-box editor-box" :class="{'edit-mode' : ctx.isEditMode}">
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
    </section>

    <!-- .env -->
    <section class="stack-file" aria-labelledby="stack-file-env">
        <h2 id="stack-file-env" class="stack-file__name">.env</h2>
        <p v-if="!ctx.isEditMode && !ctx.stack.composeENV?.trim()" class="stack-file__empty">{{ $t("envFileEmpty") }}</p>
        <div v-else class="shadow-box editor-box" :class="{'edit-mode' : ctx.isEditMode}">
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
    </section>
</template>

<script setup lang="ts">
/**
 * compose.yaml and .env code editors. Editor focus is written to the stack
 * context: while an editor has focus the YAML is the source of truth,
 * otherwise the form is.
 *
 * Both files, one below the other, for the Compose tab.
 */
import CodeMirror from "vue-codemirror6";
import { yaml } from "@codemirror/lang-yaml";
import { python } from "@codemirror/lang-python";
import { editorTheme } from "../../editorTheme";
import { lineNumbers, EditorView } from "@codemirror/view";
import type { EditorState } from "@codemirror/state";
import { useStackContext } from "./context";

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

<style scoped lang="scss">
.stack-file + .stack-file {
    margin-top: var(--dk-space-5);
}

.stack-file__name {
    margin: 0 0 var(--dk-space-2);
    color: var(--dk-color-text-strong);
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-sm);
    font-weight: 600;
}

.stack-file__empty {
    margin: 0;
    padding: var(--dk-space-3) var(--dk-space-4);
    border: 1px dashed var(--dk-color-border);
    border-radius: var(--dk-radius-sm);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
}
</style>
