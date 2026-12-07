<template>
    <div class="settings-row" :class="{ 'settings-row--stacked': stacked }">
        <div class="settings-row__text">
            <component :is="htmlFor ? 'label' : 'div'" :id="labelId" :for="htmlFor" class="settings-row__label">{{ label }}</component>
            <p v-if="hint || $slots.hint" :id="hintId" class="settings-row__hint">
                <slot name="hint">{{ hint }}</slot>
            </p>
        </div>
        <div class="settings-row__control">
            <slot :label-id="labelId" :hint-id="hint || $slots.hint ? hintId : undefined" />
        </div>
    </div>
</template>

<script setup lang="ts">
/**
 * One setting: label and hint on the left, its control on the right (below
 * on phones, or with `stacked`). The default slot gets `labelId` and
 * `hintId` for aria-labelledby / aria-describedby.
 */
import { useId } from "vue";

defineProps<{
    label: string;
    hint?: string;
    /** id of the input the label is for */
    htmlFor?: string;
    /** Control below the text, full width (text fields, editors) */
    stacked?: boolean;
}>();
const id = useId();
const labelId = `settings-row-${id}`;
const hintId = `settings-row-hint-${id}`;
</script>

<style scoped lang="scss">
.settings-row {
    display: flex;
    align-items: center;
    gap: var(--dk-space-3) var(--dk-space-5);
    padding: var(--dk-space-3) 0;

    & + & {
        border-top: 1px solid var(--dk-color-border);
    }
}

.settings-row__text {
    flex: 1;
    min-width: 0;
}

.settings-row__label {
    display: block;
    margin: 0;
    color: var(--dk-color-text-strong);
    font-weight: 500;
}

.settings-row__hint {
    margin: 2px 0 0;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
}

.settings-row__control {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: flex-end;
    gap: var(--dk-space-2);
    max-width: 60%;
}

.settings-row--stacked {
    flex-direction: column;
    align-items: stretch;

    .settings-row__control {
        justify-content: flex-start;
        max-width: none;
    }
}

@media (max-width: 575.98px) {
    .settings-row:not(.settings-row--switch) {
        flex-wrap: wrap;
    }

    .settings-row__control {
        max-width: none;
    }
}
</style>
