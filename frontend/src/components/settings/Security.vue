<template>
    <div>
        <SettingsCard v-if="!settings.disableAuth" :title="$t('settingsAccount')">
            <SettingsRow :label="$t('Current User')">
                <span class="security-user"><font-awesome-icon icon="user" aria-hidden="true" /> {{ $root.username }}</span>
                <DkButton id="logout-btn" variant="outline-neutral" icon="sign-out-alt" @click="$root.logout">{{ $t("Logout") }}</DkButton>
            </SettingsRow>
        </SettingsCard>

        <SettingsCard v-if="settingsLoaded && !settings.disableAuth" :title="$t('Change Password')" :description="$t('changePasswordDesc')">
            <form class="security-password" autocomplete="off" @submit.prevent="savePassword">
                <SettingsRow :label="$t('Current Password')" html-for="current-password">
                    <input id="current-password" v-model="password.currentPassword" type="password" class="form-control security-input" autocomplete="current-password" required>
                </SettingsRow>
                <SettingsRow :label="$t('New Password')" html-for="new-password">
                    <input id="new-password" v-model="password.newPassword" type="password" class="form-control security-input" autocomplete="new-password" required>
                </SettingsRow>
                <SettingsRow :label="$t('Repeat New Password')" html-for="repeat-new-password">
                    <div class="security-field">
                        <input
                            id="repeat-new-password"
                            v-model="password.repeatNewPassword"
                            type="password"
                            class="form-control security-input"
                            :class="{ 'is-invalid': invalidPassword }"
                            autocomplete="new-password"
                            :aria-invalid="invalidPassword"
                            aria-describedby="password-mismatch"
                            required
                        >
                        <div v-if="invalidPassword" id="password-mismatch" class="invalid-feedback d-block">{{ $t("passwordNotMatchMsg") }}</div>
                    </div>
                </SettingsRow>
                <div class="security-actions">
                    <DkButton type="submit" variant="primary">{{ $t("Update Password") }}</DkButton>
                </div>
            </form>
        </SettingsCard>

        <SettingsCard v-if="settingsLoaded" :title="$t('settingsAuthentication')" danger>
            <SettingsRow :label="settings.disableAuth ? $t('authDisabledTitle') : $t('authEnabledTitle')" :hint="settings.disableAuth ? $t('authDisabledHint') : $t('authEnabledHint')">
                <DkButton v-if="settings.disableAuth" id="enableAuth-btn" variant="primary" icon="lock" @click="enableAuth">{{ $t("Enable Auth") }}</DkButton>
                <DkButton v-else id="disableAuth-btn" variant="outline-danger" @click="confirmDisableAuth">{{ $t("Disable Auth") }}</DkButton>
            </SettingsRow>
        </SettingsCard>

        <SettingsCard v-if="settingsLoaded" :title="$t('auditLog')" :description="$t('auditRetentionDesc')">
            <SettingsRow :label="$t('auditRetention')">
                <div class="segmented" role="radiogroup" :aria-label="$t('auditRetention')">
                    <button
                        v-for="days in AUDIT_RETENTION"
                        :id="`audit-retention-${days}`"
                        :key="days"
                        type="button"
                        role="radio"
                        class="segmented__item"
                        :class="{ active: auditRetention === days }"
                        :aria-checked="auditRetention === days"
                        @click="auditRetention !== days && settingsContext.saveSetting('auditRetentionDays', days)"
                    >
                        {{ days === 0 ? $t("auditRetentionForever") : $tc("auditRetentionDays", days, [ days ]) }}
                    </button>
                </div>
            </SettingsRow>
            <SettingsRow :label="$t('logsAuditLink')">
                <router-link to="/logs/audit" class="security-audit-link">{{ $t("logsOpenAudit") }}</router-link>
            </SettingsRow>
        </SettingsCard>

        <TwoFADialog ref="TwoFADialog" />

        <Confirm ref="confirmDisableAuth" btn-style="btn-danger" :yes-text="$t('I understand, please disable')" :no-text="$t('Leave')" @yes="disableAuth">
            <i18n-t keypath="disableauth.message1" tag="p">
                <template #disableAuth>
                    <strong>{{ $t('disableAuth') }}</strong>
                </template>
            </i18n-t>

            <i18n-t keypath="disableauth.message2" tag="p">
                <template #scenarios>
                    <strong>{{ $t('scenarios') }}</strong>
                </template>
            </i18n-t>

            <p>{{ $t("Please use this option carefully!") }}</p>

            <div class="mb-3">
                <label for="current-password2" class="form-label">
                    {{ $t("Current Password") }}
                </label>
                <input
                    id="current-password2"
                    v-model="password.currentPassword"
                    type="password"
                    class="form-control"
                    required
                />
            </div>
        </Confirm>
    </div>
</template>

<script>
import { SETTINGS_CONTEXT } from "./context";
import Confirm from "../../components/Confirm.vue";
import TwoFADialog from "../../components/TwoFADialog.vue";
import SettingsCard from "./SettingsCard.vue";
import SettingsRow from "./SettingsRow.vue";
import DkButton from "../ui/DkButton.vue";

export default {
    components: {
        Confirm,
        TwoFADialog,
        SettingsCard,
        SettingsRow,
        DkButton,
    },
    inject: {
        settingsContext: { from: SETTINGS_CONTEXT },
    },

    data() {
        return {
            AUDIT_RETENTION: [ 30, 90, 365, 0 ],
            invalidPassword: false,
            password: {
                currentPassword: "",
                newPassword: "",
                repeatNewPassword: "",
            }
        };
    },

    computed: {
        settings() {
            return this.settingsContext.settings;
        },
        saveSettings() {
            return this.settingsContext.saveSettings;
        },
        settingsLoaded() {
            return this.settingsContext.settingsLoaded;
        },
        auditRetention() {
            const days = this.settings.auditRetentionDays;
            return this.AUDIT_RETENTION.includes(days) ? days : 90;
        },
    },

    watch: {
        "password.repeatNewPassword"() {
            this.invalidPassword = false;
        },
    },

    methods: {
        /** Check new passwords match before saving them */
        savePassword() {
            if (this.password.newPassword !== this.password.repeatNewPassword) {
                this.invalidPassword = true;
            } else {
                this.$root
                    .getSocket()
                    .emit("changePassword", this.password, (res) => {
                        this.$root.toastRes(res);
                        if (res.ok) {
                            this.password.currentPassword = "";
                            this.password.newPassword = "";
                            this.password.repeatNewPassword = "";
                        }
                    });
            }
        },

        /** Disable authentication for web app access */
        disableAuth() {
            this.settings.disableAuth = true;

            // Need current password to disable auth
            // Set it to empty if done
            this.saveSettings(() => {
                this.password.currentPassword = "";
                this.$root.username = null;
                this.$root.socketIO.token = "autoLogin";
            }, this.password.currentPassword);
        },

        /** Enable authentication for web app access */
        enableAuth() {
            this.settings.disableAuth = false;
            this.saveSettings();
            this.$root.storage().removeItem("token");
            location.reload();
        },

        /** Show confirmation dialog for disable auth */
        confirmDisableAuth() {
            this.$refs.confirmDisableAuth.show();
        },

    },
};
</script>

<style scoped lang="scss">
.security-user {
    display: inline-flex;
    align-items: center;
    gap: var(--dk-space-2);
    margin-right: var(--dk-space-2);
    color: var(--dk-color-text-strong);
    font-weight: 500;
}

.security-input,
.security-field {
    width: 260px;
    max-width: 100%;
}

.security-actions {
    display: flex;
    justify-content: flex-end;
    padding: 0 0 var(--dk-space-3);
}
</style>
