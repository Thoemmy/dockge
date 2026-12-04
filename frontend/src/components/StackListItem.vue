<template>
    <router-link :to="url" :class="{ dim: !stack.isManagedByDockge, detailed }" class="item">
        <DkStatus :status="stack.status" hide-label class="item__status" />
        <span class="item__text">
            <span class="item__name">{{ stack.name }}</span>
            <span v-if="detailed" class="item__sub">{{ subtitle }}</span>
        </span>
        <font-awesome-icon v-if="detailed" icon="chevron-right" class="item__chevron" aria-hidden="true" />
    </router-link>
</template>

<script>
import DkStatus from "./ui/DkStatus.vue";
import { statusNameShort } from "../../../common/util-common";

export default {
    components: {
        DkStatus,
    },
    props: {
        /** Stack this represents */
        stack: {
            type: Object,
            default: null,
        },
        /** Two-line row with the status written out and a chevron (stacks page) */
        detailed: {
            type: Boolean,
            default: false,
        },
    },
    computed: {
        url() {
            if (this.stack.endpoint) {
                return `/compose/${this.stack.name}/${this.stack.endpoint}`;
            } else {
                return `/compose/${this.stack.name}`;
            }
        },

        /** Status in words, and a note for stacks Dockge doesn't manage */
        subtitle() {
            const key = statusNameShort(this.stack.status);
            const status = key === "?" ? this.$t("unknown") : this.$t(key);
            return this.stack.isManagedByDockge ? status : `${status} · ${this.$t("notManaged")}`;
        },
    },
};
</script>

<style lang="scss" scoped>
.item {
    display: flex;
    align-items: center;
    gap: var(--dk-space-3);
    width: 100%;
    min-height: 36px;
    padding: 6px var(--dk-space-3);
    border-radius: var(--dk-radius-sm);
    color: var(--dk-color-text);
    text-decoration: none;
    transition: background-color var(--dk-duration-fast);

    &:hover {
        background-color: var(--dk-color-hover);
    }

    // The open stack: a tint and an accent bar on the left
    &.active {
        background-color: var(--dk-color-selected);
        color: var(--dk-color-text-strong);
        box-shadow: inset 2px 0 0 var(--dk-color-accent);
    }

    &.detailed {
        min-height: 60px;
        border-radius: 0;
        border-bottom: 1px solid var(--dk-color-border);
    }
}

.item__text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    margin-right: auto;
}

.item__name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--dk-font-size-md);
    font-weight: 500;

    .detailed & {
        font-size: var(--dk-font-size-base);
    }
}

.item__sub {
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
}

.item__chevron {
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.dim {
    opacity: 0.6;
}
</style>
