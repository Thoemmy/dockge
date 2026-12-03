<template>
    <DkModal v-model="open" :title="title || $t('Confirm')">
        <slot />
        <template #footer>
            <DkButton :variant="yesVariant" @click="yes">
                {{ yesText }}
            </DkButton>
            <DkButton variant="secondary" @click="no">
                {{ noText }}
            </DkButton>
        </template>
    </DkModal>
</template>

<script>
import DkModal from "./ui/DkModal.vue";
import DkButton from "./ui/DkButton.vue";

export default {
    components: {
        DkModal,
        DkButton,
    },
    props: {
        /** Style of the confirm button, as a Bootstrap button class (e.g. "btn-danger") */
        btnStyle: {
            type: String,
            default: "btn-primary",
        },
        /** Text to use as yes */
        yesText: {
            type: String,
            default: "Yes",     // TODO: No idea what to translate this
        },
        /** Text to use as no */
        noText: {
            type: String,
            default: "No",
        },
        /** Title to show on modal. Defaults to translated version of "Config" */
        title: {
            type: String,
            default: null,
        }
    },
    emits: [ "yes", "no" ],
    data: () => ({
        open: false,
    }),
    computed: {
        yesVariant() {
            return this.btnStyle.replace(/^btn-/, "");
        },
    },
    methods: {
        /**
         * Show the confirm dialog
         * @returns {void}
         */
        show() {
            this.open = true;
        },
        /**
         * @fires string "yes" Notify the parent when Yes is pressed
         * @returns {void}
         */
        yes() {
            this.open = false;
            this.$emit("yes");
        },
        /**
         * The close button, Escape and the backdrop just close the dialog, as before
         * @fires string "no" Notify the parent when No is pressed
         * @returns {void}
         */
        no() {
            this.open = false;
            this.$emit("no");
        }
    },
};
</script>
