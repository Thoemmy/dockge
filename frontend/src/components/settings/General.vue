<template>
    <div>
        <SettingsCard :title="$t('settingsInterface')" :description="$t('settingsInterfaceDesc')">
            <SettingsRow :label="$t('Language')" html-for="settings-language">
                <select id="settings-language" v-model="$root.language" class="form-select settings-select">
                    <option v-for="lang in $i18n.availableLocales" :key="lang" :value="lang">
                        {{ $i18n.messages[lang].languageName }}
                    </option>
                </select>
            </SettingsRow>
            <SettingsRow v-slot="{ labelId }" :label="$t('Theme')">
                <div class="segmented settings-theme" role="radiogroup" :aria-labelledby="labelId">
                    <button
                        v-for="option in themes"
                        :key="option.value"
                        type="button"
                        role="radio"
                        class="segmented__item"
                        :class="{ active: $root.userTheme === option.value }"
                        :aria-checked="$root.userTheme === option.value"
                        @click="$root.userTheme = option.value"
                    >
                        <font-awesome-icon :icon="option.icon" aria-hidden="true" /> {{ $t(option.label) }}
                    </button>
                </div>
            </SettingsRow>
        </SettingsCard>

        <SettingsCard v-if="$root.can('admin')" :title="$t('settingsAddress')">
            <SettingsRow :label="$t('primaryHostname')" :hint="$t('primaryHostnameHint')" html-for="settings-hostname" stacked>
                <form class="settings-inline-form" autocomplete="off" @submit.prevent="saveHostname">
                    <input
                        id="settings-hostname"
                        v-model="hostname"
                        class="form-control"
                        :placeholder="$t('CurrentHostname')"
                        :disabled="!settingsLoaded"
                        spellcheck="false"
                    >
                    <DkButton variant="outline-neutral" :disabled="!settingsLoaded" @click="hostname = currentHost">{{ $t("useCurrentHostname") }}</DkButton>
                    <DkButton type="submit" variant="primary" :disabled="!hostnameChanged">{{ $t("Save") }}</DkButton>
                </form>
            </SettingsRow>
        </SettingsCard>

        <SettingsCard v-if="$root.can('admin')" :title="$t('settingsKontamaUpdates')">
            <SettingsRow v-slot="{ labelId, hintId }" :label="$t('Show update if available')" :hint="$t('showUpdateHint')">
                <DkSwitch :model-value="!!settings.checkUpdate" :labelledby="labelId" :describedby="hintId" :disabled="!settingsLoaded" @update:model-value="saveSetting('checkUpdate', $event)" />
            </SettingsRow>
            <SettingsRow v-slot="{ labelId, hintId }" :label="$t('Also check beta release')" :hint="$t('checkBetaHint')">
                <DkSwitch :model-value="!!settings.checkBeta" :labelledby="labelId" :describedby="hintId" :disabled="!settingsLoaded || !settings.checkUpdate" @update:model-value="saveSetting('checkBeta', $event)" />
            </SettingsRow>
        </SettingsCard>
    </div>
</template>

<script setup lang="ts">
/** Settings → General: language and theme (this browser), address, update notices */
import { computed, inject, ref, watch } from "vue";
import { SETTINGS_CONTEXT } from "./context";
import SettingsCard from "./SettingsCard.vue";
import SettingsRow from "./SettingsRow.vue";
import DkButton from "../ui/DkButton.vue";
import DkSwitch from "../ui/DkSwitch.vue";

const ctx = inject(SETTINGS_CONTEXT)!;
const settings = computed(() => ctx.settings);
const settingsLoaded = computed(() => ctx.settingsLoaded);
const saveSetting = (key: string, value: boolean | number | string) => ctx.saveSetting(key, value);

const themes = [
    { value: "light",
        label: "Light",
        icon: "sun" },
    { value: "dark",
        label: "Dark",
        icon: "moon" },
    { value: "auto",
        label: "Auto",
        icon: "circle-half-stroke" },
];

const currentHost = location.hostname;
const hostname = ref("");
watch(() => settings.value.primaryHostname, value => {
    hostname.value = value ?? "";
}, { immediate: true });
const hostnameChanged = computed(() => settingsLoaded.value && hostname.value.trim() !== (settings.value.primaryHostname ?? ""));

/** Save the primary hostname */
function saveHostname() {
    if (hostnameChanged.value) {
        saveSetting("primaryHostname", hostname.value.trim());
    }
}
</script>

<style scoped lang="scss">
.settings-select {
    width: 220px;
    max-width: 100%;
}

.settings-theme {
    min-width: 260px;
}

.settings-theme .segmented__item {
    padding: 5px var(--dk-space-2);
    font-size: var(--dk-font-size-sm);
}

.settings-inline-form {
    display: flex;
    flex-wrap: wrap;
    gap: var(--dk-space-2);
    width: 100%;

    .form-control {
        flex: 1;
        min-width: 200px;
    }
}

// Phones: the field on its own line, the buttons below it
@media (max-width: 767.98px) {
    .settings-inline-form .form-control {
        flex-basis: 100%;
    }
}
</style>
