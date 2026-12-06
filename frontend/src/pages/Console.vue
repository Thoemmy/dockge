<template>
    <transition name="slide-fade" appear>
        <div v-if="!processing" class="console-page">
            <header class="dk-page-head">
                <h1 class="dk-page-title">{{ $t("console") }}</h1>
            </header>

            <section v-if="enableConsole" class="dk-panel console-page__panel" :aria-label="$t('console')">
                <Terminal class="terminal" :rows="20" mode="mainTerminal" name="console" :endpoint="endpoint"></Terminal>
            </section>

            <section v-else class="dk-panel console-off" role="note" aria-labelledby="console-off-title">
                <header class="dk-panel__head">
                    <h2 id="console-off-title" class="dk-panel__title">
                        <font-awesome-icon icon="triangle-exclamation" class="console-off__icon" aria-hidden="true" />
                        {{ $t("Console is not enabled") }}
                    </h2>
                </header>
                <div class="console-off__body">
                    <i18n-t keypath="ConsoleNotEnabledMSG1" tag="p">
                        <template #docker><code>{{ $t('dockerCode') }}</code></template>
                        <template #rm><code>{{ $t('rmCode') }}</code></template>
                    </i18n-t>
                    <i18n-t keypath="ConsoleNotEnabledMSG2" tag="p">
                        <template #rmRf>
                            <code>{{ $t('rmRfCode') }}</code>
                        </template>
                    </i18n-t>
                    <i18n-t keypath="ConsoleNotEnabledMSG3" tag="p">
                        <template #envVar>
                            <code>{{ $t('envVarCode') }}</code>
                        </template>
                    </i18n-t>
                </div>
            </section>
        </div>
    </transition>
</template>

<script>
export default {
    components: {
    },
    data() {
        return {
            processing: true,
            enableConsole: false,
        };
    },
    computed: {
        endpoint() {
            return this.$route.params.endpoint || "";
        },
    },
    mounted() {
        this.$root.emitAgent(this.endpoint, "checkMainTerminal", (res) => {
            this.enableConsole = res.ok;
            this.processing = false;
        });
    },
    methods: {

    }
};
</script>

<style scoped lang="scss">
.console-page__panel {
    padding: var(--dk-space-3);
}

.terminal {
    height: 410px;
}

.console-off__icon {
    margin-right: var(--dk-space-2);
    color: var(--dk-color-status-warning);
}

.console-off__body {
    padding: var(--dk-space-4);
    color: var(--dk-color-text);
    font-size: var(--dk-font-size-md);

    p:last-child {
        margin-bottom: 0;
    }

    code {
        padding: 1px 5px;
        border-radius: var(--dk-radius-sm);
        background: var(--dk-color-hover);
        color: var(--dk-color-text-strong);
    }
}
</style>
