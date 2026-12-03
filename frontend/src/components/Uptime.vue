<template>
    <DkBadge :tone="color" pill :class="{ 'fixed-width': fixedWidth }">{{ statusName }}</DkBadge>
</template>

<script>
import { statusColor, statusNameShort } from "../../../common/util-common";
import DkBadge from "./ui/DkBadge.vue";

export default {
    components: {
        DkBadge,
    },
    props: {
        stack: {
            type: Object,
            default: null,
        },
        fixedWidth: {
            type: Boolean,
            default: false,
        },
    },

    computed: {
        uptime() {
            return this.$t("notAvailableShort");
        },

        color() {
            return statusColor(this.stack?.status);
        },

        statusName() {
            return this.$t(statusNameShort(this.stack?.status));
        },
    },
};
</script>

<style scoped>
.badge {
    min-width: 62px;

}

.fixed-width {
    width: 62px;
    overflow: hidden;
    text-overflow: ellipsis;
}
</style>
