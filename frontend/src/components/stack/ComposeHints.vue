<template>
    <section v-if="hints.length > 0" class="compose-hints" :class="{ 'compose-hints--open': open }" :aria-label="$t('composeHints')">
        <button id="compose-hints-toggle" type="button" class="compose-hints__head" :aria-expanded="open ? 'true' : 'false'" aria-controls="compose-hints-list" @click="toggle">
            <font-awesome-icon icon="circle-info" class="compose-hints__icon" aria-hidden="true" />
            <span class="compose-hints__title">{{ shown.length > 0 ? $tc("composeHintsCount", shown.length, [ shown.length ]) : $t("composeHintsNone") }}</span>
            <span class="compose-hints__sub">{{ $t("composeHintsSub") }}</span>
            <span v-if="hiddenHints.length > 0" class="compose-hints__hidden-count">{{ $tc("composeHintsHiddenCount", hiddenHints.length, [ hiddenHints.length ]) }}</span>
            <font-awesome-icon :icon="open ? 'chevron-up' : 'chevron-down'" class="compose-hints__chevron" aria-hidden="true" />
        </button>

        <div v-show="open" id="compose-hints-list" class="compose-hints__body">
            <ul v-if="shown.length > 0" class="compose-hints__list">
                <li v-for="hint in shown" :key="hint.id" class="compose-hint" :data-hint="hint.id" :data-rule="hint.rule">
                    <font-awesome-icon :icon="ICONS[hint.rule]" class="compose-hint__icon" aria-hidden="true" />
                    <div class="compose-hint__text">
                        <span class="compose-hint__line">
                            <button type="button" class="compose-hint__service" :title="$t('composeHintGoTo')" @click="emit('select', hint.service)">{{ hint.service }}</button>
                            {{ $t(`composeHint_${hint.rule}`, [ hint.value ]) }}
                        </span>
                        <span class="compose-hint__fix">{{ $t(`composeHintFix_${hint.rule}`) }}</span>
                    </div>
                    <DkButton size="sm" variant="outline-neutral" class="compose-hint__hide" :disabled="!canHide || busy" :title="canHide ? $t('composeHintHideTitle') : $t('composeHintNeedsName')" @click="setHidden(hint, true)">{{ $t("composeHintHide") }}</DkButton>
                </li>
            </ul>
            <p v-else class="compose-hints__empty">{{ $t("composeHintsAllHidden") }}</p>

            <template v-if="hiddenHints.length > 0">
                <button id="compose-hints-show-hidden" type="button" class="compose-hints__more" :aria-expanded="showHidden ? 'true' : 'false'" @click="showHidden = !showHidden">
                    {{ showHidden ? $t("composeHintsHideHidden") : $tc("composeHintsShowHidden", hiddenHints.length, [ hiddenHints.length ]) }}
                </button>
                <ul v-if="showHidden" class="compose-hints__list compose-hints__list--hidden">
                    <li v-for="hint in hiddenHints" :key="hint.id" class="compose-hint compose-hint--hidden" :data-hint="hint.id" :data-rule="hint.rule">
                        <font-awesome-icon icon="eye-slash" class="compose-hint__icon" aria-hidden="true" />
                        <div class="compose-hint__text">
                            <span class="compose-hint__line"><strong>{{ hint.service }}</strong> {{ $t(`composeHint_${hint.rule}`, [ hint.value ]) }}</span>
                        </div>
                        <DkButton size="sm" variant="outline-neutral" class="compose-hint__unhide" :disabled="busy" @click="setHidden(hint, false)">{{ $t("composeHintShow") }}</DkButton>
                    </li>
                </ul>
            </template>
        </div>
    </section>
</template>

<script setup lang="ts">
/**
 * Hints about the compose file while it is edited: an image without a fixed
 * version, ports open on all interfaces, privileged containers, the Docker
 * socket, and services without a restart policy, healthcheck or memory
 * limit. Only hints; a deploy is never blocked. A hint can be hidden for
 * this stack; the host remembers that, compose.yaml stays as it is.
 */
import { computed, getCurrentInstance, ref, watch } from "vue";
import DkButton from "../ui/DkButton.vue";
import { useStackContext } from "./context";
import { composeHints } from "./composeHints";
import type { ComposeHint, HintRule } from "./composeHints";

const ICONS: Record<HintRule, string> = {
    latest: "tag",
    ports: "network-wired",
    privileged: "shield-halved",
    docker_socket: "plug",
    restart: "rotate",
    healthcheck: "heart-pulse",
    memory: "memory",
};
const OPEN_KEY = "kontama.composeHintsOpen";

const emit = defineEmits<{
    /** Show this service in the editor */
    (e: "select", service: string): void;
}>();

const ctx = useStackContext();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

const open = ref(localStorage.getItem(OPEN_KEY) !== "0");
const showHidden = ref(false);
const hidden = ref<string[]>([]);
const busy = ref(false);

const stackName = computed(() => String(ctx.stack?.name ?? ""));
const canHide = computed(() => /^[a-z0-9_-]+$/.test(stackName.value));

// The file with .env values, so ${IMAGE_TAG} counts as what it will be
const hints = computed<ComposeHint[]>(() => composeHints(ctx.envsubstJSONConfig));
const shown = computed(() => hints.value.filter(hint => !hidden.value.includes(hint.id)));
const hiddenHints = computed(() => hints.value.filter(hint => hidden.value.includes(hint.id)));

/** Open or close the list, and remember it */
function toggle() {
    open.value = !open.value;
    localStorage.setItem(OPEN_KEY, open.value ? "1" : "0");
}

/** The hints hidden for this stack, from its host */
function load() {
    hidden.value = [];
    if (!canHide.value || ctx.isAdd) {
        return;
    }
    const name = stackName.value;
    root.emitAgent(ctx.endpoint, "composeHintsHidden", name, (res: { ok: boolean; hidden?: string[] }) => {
        if (res.ok && name === stackName.value) {
            hidden.value = res.hidden ?? [];
        }
    });
}

/**
 * Hide a hint for this stack, or show it again
 * @param hint Hint
 * @param value Hide
 */
function setHidden(hint: ComposeHint, value: boolean) {
    busy.value = true;
    root.emitAgent(ctx.endpoint, "setComposeHintHidden", stackName.value, hint.id, value, (res: { ok: boolean; msg?: string; hidden?: string[] }) => {
        busy.value = false;
        if (!res.ok) {
            root.toastRes(res);
            return;
        }
        hidden.value = res.hidden ?? [];
    });
}

watch(() => `${ctx.endpoint}/${stackName.value}/${ctx.isAdd}`, load, { immediate: true });
</script>

<style scoped lang="scss">
.compose-hints {
    margin-bottom: var(--dk-space-3);
    border: 1px solid var(--dk-color-border);
    border-left: 3px solid var(--dk-color-status-warning);
    border-radius: var(--dk-radius-md, 8px);
    background: var(--dk-color-surface);
}

.compose-hints__head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-1) var(--dk-space-2);
    width: 100%;
    padding: var(--dk-space-2) var(--dk-space-3);
    border: 0;
    background: none;
    color: var(--dk-color-text);
    font-size: var(--dk-font-size-sm);
    text-align: left;
}

.compose-hints__icon {
    color: var(--dk-color-status-warning);
}

.compose-hints__title {
    color: var(--dk-color-text-strong);
    font-weight: 600;
}

.compose-hints__sub,
.compose-hints__hidden-count {
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.compose-hints__chevron {
    margin-left: auto;
    color: var(--dk-color-text-muted);
}

.compose-hints__body {
    padding: 0 var(--dk-space-3) var(--dk-space-2);
}

.compose-hints__list {
    margin: 0;
    padding: 0;
    list-style: none;
}

.compose-hint {
    display: flex;
    align-items: flex-start;
    gap: var(--dk-space-2);
    padding: var(--dk-space-2) 0;
    border-top: 1px solid var(--dk-color-border);
    font-size: var(--dk-font-size-sm);
}

.compose-hint__icon {
    flex: 0 0 auto;
    width: 1rem;
    margin-top: 3px;
    color: var(--dk-color-text-muted);
}

.compose-hint__text {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
}

.compose-hint__line {
    color: var(--dk-color-text);
    word-break: break-word;
}

.compose-hint__service {
    padding: 0;
    border: 0;
    background: none;
    color: var(--dk-color-text-strong);
    font-weight: 600;
    text-decoration: underline;
    text-decoration-color: var(--dk-color-border-strong);
    text-underline-offset: 2px;
}

.compose-hint__fix {
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.compose-hint__hide,
.compose-hint__unhide {
    flex: 0 0 auto;
}

.compose-hint--hidden .compose-hint__line {
    color: var(--dk-color-text-muted);
}

.compose-hints__empty {
    margin: 0;
    padding: var(--dk-space-2) 0;
    border-top: 1px solid var(--dk-color-border);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
}

.compose-hints__more {
    padding: var(--dk-space-1) 0;
    border: 0;
    background: none;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
    text-decoration: underline;
}
</style>
