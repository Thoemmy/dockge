<template>
    <div class="stack-editor" :class="`stack-editor--${currentView}`">
        <p v-if="ctx.gitStatus" class="stack-editor__git">
            <font-awesome-icon icon="code-branch" aria-hidden="true" />
            {{ $t("editingGitStack") }}
        </p>
        <div class="stack-editor__bar">
            <div class="view-switch" role="radiogroup" :aria-label="$t('editorView')">
                <button
                    v-for="item in views"
                    :key="item.value"
                    type="button"
                    role="radio"
                    class="view-switch__item"
                    :class="{ active: currentView === item.value }"
                    :aria-checked="currentView === item.value"
                    @click="setView(item.value)"
                >
                    {{ item.label }}
                    <span v-if="item.value === 'diff' && ctx.changeCount > 0" class="view-switch__count">{{ ctx.changeCount }}</span>
                </button>
            </div>
        </div>

        <EditorDiff v-if="currentView === 'diff'" />

        <div v-else class="stack-editor__grid">
            <EditorNav v-if="currentView !== 'yaml'" v-model="selected" class="stack-editor__nav" :chips="isMobile" />

            <EditorFile v-if="showFile" v-model:file="file" class="stack-editor__file" />

            <section v-if="showInspector" class="stack-editor__inspector dk-panel" :aria-label="inspectorTitle">
                <div class="dk-panel__body">
                    <ServiceInspector v-if="selectedService" :key="selectedService" :name="selectedService" @delete="deleteService" />
                    <template v-else>
                        <h3 class="stack-editor__title">{{ inspectorTitle }}</h3>
                        <StackGeneralForm v-if="selected === 'general'" />
                        <StackNetworks v-else-if="selected === 'networks'" />
                        <StackExtraUrls v-else-if="selected === 'urls'" />
                        <p v-else-if="selected === 'env'" class="stack-editor__hint">{{ $t("envHint", [ '${NAME}' ]) }}</p>
                        <p v-else class="stack-editor__hint">{{ $t("selectServiceHint") }}</p>
                    </template>
                </div>
                <ComposeHints v-if="!showFile" class="stack-editor__hints" />
            </section>
        </div>
    </div>
</template>

<script setup lang="ts">
/**
 * The stack page while editing: the services and stack sections on the
 * left, the files in the middle and a form for the selection on the right.
 * Split, YAML only, Form only, or the unsaved changes as a diff; phones get
 * Form, YAML and Diff, one at a time.
 */
import { computed, getCurrentInstance, provide, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import ComposeHints from "./ComposeHints.vue";
import EditorDiff from "./EditorDiff.vue";
import EditorFile from "./EditorFile.vue";
import EditorNav from "./EditorNav.vue";
import ServiceInspector from "./ServiceInspector.vue";
import StackExtraUrls from "./StackExtraUrls.vue";
import StackGeneralForm from "./StackGeneralForm.vue";
import StackNetworks from "./StackNetworks.vue";
import { HINT_STATE, createHintState } from "./composeHintsState";
import { useStackContext } from "./context";

type View = "split" | "yaml" | "form" | "diff";

const VIEW_KEY = "kontama.editorView";

const ctx = useStackContext();
const { t } = useI18n();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

const isMobile = computed(() => Boolean(root?.isMobile));

const view = ref<View>(([ "split", "yaml", "form", "diff" ] as View[]).find(value => value === localStorage.getItem(VIEW_KEY)) ?? "split");

/** Phones have no room for Split: they get the form */
const currentView = computed<View>(() => isMobile.value && view.value === "split" ? "form" : view.value);

const views = computed(() => [
    ...(isMobile.value ? [] : [{
        value: "split" as View,
        label: t("viewSplit"),
    }]),
    {
        value: "yaml" as View,
        label: t("viewYaml"),
    },
    {
        value: "form" as View,
        label: t("viewForm"),
    },
    {
        value: "diff" as View,
        label: t("viewDiff"),
    },
]);

/**
 * Switch the view and remember it
 * @param value View
 */
function setView(value: View) {
    view.value = value;
    localStorage.setItem(VIEW_KEY, value);
}

const serviceNames = computed(() => Object.keys(ctx.jsonConfig.services ?? {}));

/** Selection in the nav: service:<name>, general, networks, urls or env */
const selected = ref(ctx.isAdd ? "general" : serviceNames.value.length > 0 ? `service:${serviceNames.value[0]}` : "networks");

const selectedService = computed(() => {
    if (!selected.value.startsWith("service:")) {
        return "";
    }
    const name = selected.value.slice("service:".length);
    return serviceNames.value.includes(name) ? name : "";
});

/** File shown in the editor */
const file = ref<"compose" | "env">("compose");

// Choosing .env opens it; choosing something else brings back the compose file
watch(selected, (value) => {
    file.value = value === "env" ? "env" : "compose";
});

/** The Form view shows the file only for .env, which has no form */
const showFile = computed(() => currentView.value === "yaml" || currentView.value === "split" || selected.value === "env");
const showInspector = computed(() => currentView.value === "split" || (currentView.value === "form" && selected.value !== "env"));

const inspectorTitle = computed(() => {
    if (selectedService.value) {
        return selectedService.value;
    }
    switch (selected.value) {
        case "general":
            return t("general");
        case "networks":
            return t("network", 2);
        case "urls":
            return t("linksUrls");
        case "env":
            return ".env";
        default:
            return t("service");
    }
});

/**
 * Show a service, from a compose hint: its form, or the YAML beside it
 * @param name Service
 */
function selectService(name: string) {
    selected.value = `service:${name}`;
    if (currentView.value === "diff" || currentView.value === "yaml") {
        setView(isMobile.value ? "form" : "split");
    }
}

// The compose hints: at the bottom of the file, or of the form when the file is not shown
provide(HINT_STATE, createHintState(ctx, root, selectService));

/**
 * Remove a service from the compose file and select the next one
 * @param name Service
 */
function deleteService(name: string) {
    const index = serviceNames.value.indexOf(name);
    delete ctx.jsonConfig.services[name];
    const rest = serviceNames.value;
    const next = rest[Math.min(index, rest.length - 1)];
    selected.value = next ? `service:${next}` : (ctx.isAdd ? "general" : "networks");
}
</script>

<style scoped lang="scss">
.stack-editor__git {
    margin: 0 0 var(--dk-space-3);
    padding: var(--dk-space-2) var(--dk-space-3);
    border-radius: var(--dk-radius-sm);
    background: color-mix(in srgb, var(--dk-color-status-warning) 14%, transparent);
    font-size: var(--dk-font-size-sm);
}

.stack-editor__bar {
    display: flex;
    justify-content: flex-end;
    margin-bottom: var(--dk-space-3);
}

.view-switch {
    display: inline-flex;
    padding: 2px;
    border: 1px solid var(--dk-color-border);
    border-radius: var(--dk-radius-sm);
    background-color: var(--dk-color-surface);
}

.view-switch__item {
    display: inline-flex;
    align-items: center;
    gap: var(--dk-space-1);
    padding: var(--dk-space-1) var(--dk-space-3);
    border: 0;
    border-radius: var(--dk-radius-xs);
    background: transparent;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);

    &:hover {
        color: var(--dk-color-text-strong);
    }

    &.active {
        background-color: var(--dk-color-selected);
        color: var(--dk-color-text-strong);
        font-weight: 600;
    }
}

.view-switch__count {
    padding: 0 0.45em;
    border-radius: var(--dk-radius-pill);
    background-color: color-mix(in srgb, var(--dk-color-status-warning) 20%, transparent);
    color: var(--dk-color-status-warning);
    font-size: var(--dk-font-size-xs);
    font-weight: 600;
}

.stack-editor__grid {
    display: grid;
    grid-template-columns: 200px minmax(0, 1fr) 340px;
    grid-template-areas: "nav file inspector";
    align-items: start;
    gap: var(--dk-space-4);
}

.stack-editor__nav {
    grid-area: nav;
    position: sticky;
    top: var(--dk-space-4);
}

.stack-editor__file {
    grid-area: file;
}

.stack-editor__inspector {
    grid-area: inspector;
    min-width: 0;
}

.stack-editor--form .stack-editor__grid {
    grid-template-columns: 200px minmax(0, 720px);
    grid-template-areas: "nav inspector";
}

.stack-editor--form .stack-editor__file {
    grid-area: inspector;
}

.stack-editor--yaml .stack-editor__grid {
    grid-template-columns: minmax(0, 1100px);
    grid-template-areas: "file";
}

// Narrower screens: the inspector goes under the file
@media (max-width: 1279.98px) {
    .stack-editor--split .stack-editor__grid {
        grid-template-columns: 180px minmax(0, 1fr);
        grid-template-areas:
            "nav file"
            "nav inspector";
    }
}

// Phones: the nav becomes a row of chips above
@media (max-width: 767.98px) {
    .stack-editor__bar {
        justify-content: stretch;

        .view-switch {
            width: 100%;
        }

        .view-switch__item {
            flex: 1;
            justify-content: center;
        }
    }

    .stack-editor__grid,
    .stack-editor--form .stack-editor__grid {
        grid-template-columns: minmax(0, 1fr);
        grid-template-areas:
            "nav"
            "inspector";
    }

    .stack-editor__nav {
        position: static;
    }
}

.stack-editor__title {
    margin: 0 0 var(--dk-space-4);
    color: var(--dk-color-text-strong);
    font-size: var(--dk-font-size-lg);
    font-weight: 600;
}

.stack-editor__hint {
    margin: 0;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
}
</style>
