<template>
    <component
        :is="tag"
        v-bind="tagAttrs"
        class="btn"
        :class="classes"
    >
        <span v-if="loading" class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>
        <font-awesome-icon v-else-if="icon" :icon="icon" :class="{ 'me-1': hasLabel() }" aria-hidden="true" />
        <template v-if="(loading || icon) && hasLabel()">{{ " " }}</template>
        <slot />
    </component>
</template>

<script lang="ts">
export type ButtonVariant =
    | "primary"
    | "neutral"
    | "secondary"
    | "danger"
    | "warning"
    | "info"
    | "outline-primary"
    | "outline-neutral"
    | "outline-danger";
</script>

<script setup lang="ts">
/**
 * Button, link-button or router-link button.
 *
 *   <DkButton variant="primary" icon="rocket" @click="deploy">Deploy</DkButton>
 *   <DkButton to="/compose" icon="plus">Compose</DkButton>
 *   <DkButton icon="trash" aria-label="Delete" />   (icon-only: give it an aria-label)
 *
 * It renders Bootstrap's .btn classes for now, so the look stays the same;
 * when the visual refresh lands only this file needs to change.
 */
import { Comment, Fragment, Text, computed, useSlots } from "vue";
import type { VNode } from "vue";
import { RouterLink } from "vue-router";

const props = withDefaults(defineProps<{
    variant?: ButtonVariant;
    size?: "sm" | "md";
    /** Router location: renders a <router-link> */
    to?: string | object;
    /** URL: renders an <a> */
    href?: string;
    target?: string;
    type?: "button" | "submit" | "reset";
    disabled?: boolean;
    /** Shows a spinner and disables the button */
    loading?: boolean;
    /** Font Awesome icon name */
    icon?: string;
    /** Pressed / selected state */
    active?: boolean;
}>(), {
    variant: "neutral",
    size: "md",
    to: undefined,
    href: undefined,
    target: undefined,
    type: "button",
    icon: undefined,
});

const slots = useSlots();
/**
 * Whether the slot renders anything: a slot whose content is all v-if'd away
 * (DkMenu's icon-only trigger) is no label
 * @param nodes Rendered slot content
 * @returns Has content
 */
function hasContent(nodes: VNode[]): boolean {
    return nodes.some((node) => {
        if (node.type === Comment) {
            return false;
        }
        if (node.type === Text) {
            return String(node.children ?? "").trim() !== "";
        }
        if (node.type === Fragment) {
            return Array.isArray(node.children) && hasContent(node.children as VNode[]);
        }
        return true;
    });
}
const hasLabel = () => !!slots.default && hasContent(slots.default());

const VARIANT_CLASS: Record<ButtonVariant, string> = {
    "primary": "btn-primary",
    "neutral": "btn-normal",
    "secondary": "btn-secondary",
    "danger": "btn-danger",
    "warning": "btn-warning",
    "info": "btn-info",
    "outline-primary": "btn-outline-primary",
    "outline-neutral": "btn-outline-normal",
    "outline-danger": "btn-outline-danger",
};

const isDisabled = computed(() => props.disabled || props.loading);

const tag = computed(() => {
    if (props.to !== undefined) {
        return RouterLink;
    }
    if (props.href !== undefined) {
        return "a";
    }
    return "button";
});

const tagAttrs = computed(() => {
    if (props.to !== undefined) {
        return {
            to: props.to,
            "aria-disabled": isDisabled.value ? "true" : undefined,
            tabindex: isDisabled.value ? -1 : undefined,
        };
    }
    if (props.href !== undefined) {
        return {
            href: isDisabled.value ? undefined : props.href,
            target: props.target,
            rel: props.target === "_blank" ? "noopener" : undefined,
            "aria-disabled": isDisabled.value ? "true" : undefined,
        };
    }
    return {
        type: props.type,
        disabled: isDisabled.value,
    };
});

const classes = computed(() => [
    VARIANT_CLASS[props.variant],
    {
        "btn-sm": props.size === "sm",
        "active": props.active,
        "disabled": isDisabled.value && tag.value !== "button",
    },
]);
</script>
