<template>
    <div class="form-container">
        <div class="form">
            <form @submit.prevent="submit">
                <h1 class="h3 mb-3 fw-normal" />

                <div v-if="ssoError" id="sso-error" class="alert alert-danger mb-3" role="alert">
                    {{ $t(ssoError) }}
                </div>

                <template v-if="sso.enabled">
                    <a id="sso-login" class="w-100 btn btn-primary sso-button" :href="`/api/oidc/login?remember=${$root.remember ? 1 : 0}`">
                        <font-awesome-icon icon="right-to-bracket" aria-hidden="true" />
                        {{ sso.label || $t("ssoSignIn") }}
                    </a>
                    <div class="sso-or" aria-hidden="true"><span>{{ $t("ssoOr") }}</span></div>
                </template>

                <div class="form-floating">
                    <input id="floatingInput" v-model="username" type="text" class="form-control" placeholder="Username" autocomplete="username" required>
                    <label for="floatingInput">{{ $t("Username") }}</label>
                </div>

                <div class="form-floating mt-3">
                    <input id="floatingPassword" v-model="password" type="password" class="form-control" placeholder="Password" autocomplete="current-password" required>
                    <label for="floatingPassword">{{ $t("Password") }}</label>
                </div>

                <div class="form-check mb-3 mt-3 d-flex justify-content-center pe-4">
                    <div class="form-check">
                        <input id="remember" v-model="$root.remember" type="checkbox" value="remember-me" class="form-check-input">

                        <label class="form-check-label" for="remember">
                            {{ $t("Remember me") }}
                        </label>
                    </div>
                </div>
                <button class="w-100 btn" :class="sso.enabled ? 'btn-outline-primary' : 'btn-primary'" type="submit" :disabled="processing">
                    {{ $t("Login") }}
                </button>

                <div v-if="res && !res.ok" class="alert alert-danger mt-3" role="alert">
                    {{ $t(res.msg) }}
                </div>
            </form>
        </div>
    </div>
</template>

<script>
const SSO_ERRORS = [ "ssoNotConfigured", "ssoProviderError", "ssoDenied", "ssoExpired", "ssoFailed", "ssoAccountOff", "ssoDomainNotAllowed" ];

export default {
    data() {
        return {
            processing: false,
            username: "",
            password: "",
            res: null,
            // Single sign-on: on, and the button's text
            sso: { enabled: false,
                label: "" },
            ssoError: "",
        };
    },

    mounted() {
        document.title += " - Login";
        // Back from a failed single sign-on
        const params = new URLSearchParams(window.location.search);
        const error = params.get("sso_error");
        if (error) {
            this.ssoError = SSO_ERRORS.includes(error) ? error : "ssoFailed";
            params.delete("sso_error");
            const rest = params.toString();
            history.replaceState(history.state, "", window.location.pathname + (rest ? `?${rest}` : ""));
        }
        this.$root.getSocket().emit("oidcInfo", (res) => {
            if (res?.ok) {
                this.sso = { enabled: res.enabled,
                    label: res.label };
            }
        });
    },

    unmounted() {
        document.title = document.title.replace(" - Login", "");
    },

    methods: {
        /**
         * Submit the user details and attempt to log in
         * @returns {void}
         */
        submit() {
            this.processing = true;

            this.$root.login(this.username, this.password, (res) => {
                this.processing = false;
                this.res = res;
            });
        },

    },
};
</script>

<style lang="scss" scoped>
.form-container {
    display: flex;
    align-items: center;
    padding-top: 40px;
    padding-bottom: 40px;
}

.form-floating {
    > label {
        padding-left: 1.3rem;
    }

    > .form-control {
        padding-left: 1.3rem;
    }
}

.sso-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--dk-space-2);
}

.sso-or {
    display: flex;
    align-items: center;
    gap: var(--dk-space-3);
    margin: var(--dk-space-4) 0;
    color: var(--dk-color-text-muted);
    font-size: 0.875rem;

    &::before,
    &::after {
        content: "";
        flex: 1;
        border-top: 1px solid var(--dk-color-border);
    }
}

.form {
    width: 100%;
    max-width: 330px;
    padding: 15px;
    margin: auto;
    text-align: center;
}
</style>
