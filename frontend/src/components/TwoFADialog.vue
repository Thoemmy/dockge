<template>
    <DkModal v-model="open" static :busy="processing" :hide-footer="!(uri && twoFAStatus == false)">
        <template #title>
            {{ $t("Setup 2FA") }}
            <DkBadge v-if="twoFAStatus == true" tone="primary">{{ $t("Active") }}</DkBadge>
            <DkBadge v-if="twoFAStatus == false" tone="primary">{{ $t("Inactive") }}</DkBadge>
        </template>

        <form @submit.prevent>
            <div class="mb-3">
                <div v-if="uri && twoFAStatus == false" class="mx-auto text-center" style="width: 210px;">
                    <vue-qrcode :key="uri" :value="uri" type="image/png" :quality="1" :color="{ light: '#ffffffff' }" />
                    <DkButton v-show="!showURI" variant="outline-primary" size="sm" class="mt-2" @click="showURI = true">{{ $t("Show URI") }}</DkButton>
                </div>
                <p v-if="showURI && twoFAStatus == false" class="text-break mt-2">{{ uri }}</p>

                <div v-if="!(uri && twoFAStatus == false)" class="mb-3">
                    <label for="current-password" class="form-label">
                        {{ $t("Current Password") }}
                    </label>
                    <input
                        id="current-password"
                        v-model="currentPassword"
                        type="password"
                        class="form-control"
                        autocomplete="current-password"
                        required
                    />
                </div>

                <DkButton v-if="uri == null && twoFAStatus == false" variant="primary" @click="prepare2FA()">
                    {{ $t("Enable 2FA") }}
                </DkButton>

                <DkButton v-if="twoFAStatus == true" variant="danger" :disabled="processing" @click="confirmDisableTwoFA()">
                    {{ $t("Disable 2FA") }}
                </DkButton>

                <div v-if="uri && twoFAStatus == false" class="mt-3">
                    <label for="twofa-token" class="form-label">{{ $t("twoFAVerifyLabel") }}</label>
                    <div class="input-group">
                        <input id="twofa-token" v-model="token" type="text" maxlength="6" class="form-control" autocomplete="one-time-code" required>
                        <DkButton variant="outline-primary" @click="verifyToken()">{{ $t("Verify Token") }}</DkButton>
                    </div>
                    <p v-show="tokenValid" class="mt-2" style="color: green;">{{ $t("tokenValidSettingsMsg") }}</p>
                </div>
            </div>
        </form>

        <template #footer>
            <DkButton variant="primary" :loading="processing" :disabled="tokenValid == false" @click="confirmEnableTwoFA()">
                {{ $t("Save") }}
            </DkButton>
        </template>
    </DkModal>

    <Confirm ref="confirmEnableTwoFA" btn-style="btn-danger" :yes-text="$t('Yes')" :no-text="$t('No')" @yes="save2FA">
        {{ $t("confirmEnableTwoFAMsg") }}
    </Confirm>

    <Confirm ref="confirmDisableTwoFA" btn-style="btn-danger" :yes-text="$t('Yes')" :no-text="$t('No')" @yes="disable2FA">
        {{ $t("confirmDisableTwoFAMsg") }}
    </Confirm>
</template>

<script lang="ts">
import Confirm from "./Confirm.vue";
import DkModal from "./ui/DkModal.vue";
import DkButton from "./ui/DkButton.vue";
import DkBadge from "./ui/DkBadge.vue";
import VueQrcode from "vue-qrcode";
import { useToast } from "vue-toastification";
const toast = useToast();

export default {
    components: {
        Confirm,
        DkModal,
        DkButton,
        DkBadge,
        VueQrcode,
    },
    props: {},
    data() {
        return {
            currentPassword: "",
            processing: false,
            uri: null,
            tokenValid: false,
            twoFAStatus: null,
            token: null,
            showURI: false,
            open: false,
        };
    },
    mounted() {
        this.getStatus();
    },
    methods: {
        /** Show the dialog */
        show() {
            this.open = true;
        },

        /** Show dialog to confirm enabling 2FA */
        confirmEnableTwoFA() {
            this.$refs.confirmEnableTwoFA.show();
        },

        /** Show dialog to confirm disabling 2FA */
        confirmDisableTwoFA() {
            this.$refs.confirmDisableTwoFA.show();
        },

        /** Prepare 2FA configuration */
        prepare2FA() {
            this.processing = true;

            this.$root.getSocket().emit("prepare2FA", this.currentPassword, (res) => {
                this.processing = false;

                if (res.ok) {
                    this.uri = res.uri;
                } else {
                    toast.error(res.msg);
                }
            });
        },

        /** Save the current 2FA configuration */
        save2FA() {
            this.processing = true;

            this.$root.getSocket().emit("save2FA", this.currentPassword, (res) => {
                this.processing = false;

                if (res.ok) {
                    this.$root.toastRes(res);
                    this.getStatus();
                    this.currentPassword = "";
                    this.open = false;
                } else {
                    toast.error(res.msg);
                }
            });
        },

        /** Disable 2FA for this user */
        disable2FA() {
            this.processing = true;

            this.$root.getSocket().emit("disable2FA", this.currentPassword, (res) => {
                this.processing = false;

                if (res.ok) {
                    this.$root.toastRes(res);
                    this.getStatus();
                    this.currentPassword = "";
                    this.open = false;
                } else {
                    toast.error(res.msg);
                }
            });
        },

        /** Verify the token generated by the user */
        verifyToken() {
            this.$root.getSocket().emit("verifyToken", this.token, this.currentPassword, (res) => {
                if (res.ok) {
                    this.tokenValid = res.valid;
                } else {
                    toast.error(res.msg);
                }
            });
        },

        /** Get current status of 2FA */
        getStatus() {
            this.$root.getSocket().emit("twoFAStatus", (res) => {
                if (res.ok) {
                    this.twoFAStatus = res.status;
                } else {
                    toast.error(res.msg);
                }
            });
        },
    },
};
</script>

<style lang="scss" scoped>
// Text inside the (teleported) dialog body. Scoped styles still apply to
// this component's own template elements wherever they're rendered.
.dark p,
.dark .form-text {
    color: var(--dk-color-text);
}
</style>
