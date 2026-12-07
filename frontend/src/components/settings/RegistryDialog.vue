<template>
    <DkModal :model-value="true" :title="$t('registryLoginTitle')" :busy="busy" :ok-title="$t('registryLogIn')" keep-open-on-ok :cancel-title="$t('cancel')" @ok="submit" @update:model-value="!$event && emit('close')">
        <form class="registry-form" @submit.prevent="submit">
            <div>
                <label for="registry-preset" class="form-label">{{ $t("registry") }}</label>
                <select id="registry-preset" v-model="preset" class="form-select" :disabled="!!server">
                    <option v-for="item in PRESETS" :key="item.server" :value="item.server">{{ item.server ? `${item.name} (${item.server})` : $t("registryOther") }}</option>
                </select>
            </div>
            <div v-if="preset === ''">
                <label for="registry-server" class="form-label">{{ $t("registryServer") }}</label>
                <input id="registry-server" v-model="host" type="text" class="form-control" placeholder="registry.example.com:5000" :disabled="!!server" required autocomplete="off" spellcheck="false" aria-describedby="registry-server-hint">
                <p id="registry-server-hint" class="registry-form__hint">{{ $t("registryServerHint") }}</p>
            </div>
            <div>
                <label for="registry-user" class="form-label">{{ $t("Username") }}</label>
                <input id="registry-user" v-model="username" type="text" class="form-control" required autocomplete="off" spellcheck="false">
            </div>
            <div>
                <label for="registry-password" class="form-label">{{ $t("registryPassword") }}</label>
                <input id="registry-password" v-model="password" type="password" class="form-control" required autocomplete="new-password" aria-describedby="registry-password-hint">
                <p id="registry-password-hint" class="registry-form__hint">{{ tokenHint }}</p>
            </div>
            <p v-if="error" class="registry-form__error" role="alert">{{ error }}</p>
            <button type="submit" hidden />
        </form>
    </DkModal>
</template>

<script setup lang="ts">
/**
 * Log in to a registry on one host. The server runs `docker login`, which
 * checks the login with the registry first, so a wrong password shows here.
 */
import { computed, getCurrentInstance, ref } from "vue";
import { useI18n } from "vue-i18n";
import DkModal from "../ui/DkModal.vue";

const props = defineProps<{
    endpoint: string;
    /** Registry to log in to, fixed (e.g. one that wants a login); none to choose */
    server?: string;
}>();

const emit = defineEmits<{
    (e: "close"): void;
    (e: "saved"): void;
}>();

/** Common registries; "" is any other */
const PRESETS = [
    { server: "docker.io",
        name: "Docker Hub",
        token: "registryTokenDockerHub" },
    { server: "ghcr.io",
        name: "GitHub",
        token: "registryTokenGitHub" },
    { server: "registry.gitlab.com",
        name: "GitLab",
        token: "registryTokenGitLab" },
    { server: "quay.io",
        name: "Quay",
        token: "registryTokenQuay" },
    { server: "",
        name: "",
        token: "registryTokenOther" },
];

const { t } = useI18n();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

const known = PRESETS.find(item => item.server && item.server === props.server);
const preset = ref(props.server ? (known ? known.server : "") : "docker.io");
const host = ref(props.server && !known ? props.server : "");
const username = ref("");
const password = ref("");
const busy = ref(false);
const error = ref("");

const tokenHint = computed(() => t(PRESETS.find(item => item.server === preset.value)?.token ?? "registryTokenOther"));

/** Log in; on an error the dialog stays open and says why */
function submit() {
    if (busy.value) {
        return;
    }
    const server = preset.value || host.value.trim();
    if (!server || !username.value.trim() || !password.value) {
        error.value = t("registryFillAll");
        return;
    }
    busy.value = true;
    error.value = "";
    root.emitAgent(props.endpoint, "registryLogin", {
        server,
        username: username.value.trim(),
        password: password.value,
    }, (res: { ok: boolean; msg?: string; msgi18n?: boolean }) => {
        busy.value = false;
        if (res.ok) {
            password.value = "";
            root.toastRes(res);
            emit("saved");
            emit("close");
        } else {
            error.value = res.msg ? (res.msgi18n ? t(res.msg) : res.msg) : t("loadFailed");
        }
    });
}
</script>

<style scoped lang="scss">
.registry-form {
    display: flex;
    flex-direction: column;
    gap: var(--dk-space-3);
}

.registry-form__hint {
    margin: var(--dk-space-1) 0 0;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.registry-form__error {
    margin: 0;
    padding: var(--dk-space-2) var(--dk-space-3);
    border-radius: var(--dk-radius-sm);
    background: color-mix(in srgb, var(--dk-color-status-exited) 12%, transparent);
    color: var(--dk-color-status-exited);
    font-size: var(--dk-font-size-sm);
    overflow-wrap: anywhere;
}
</style>
