<template>
    <section class="dk-panel mb-4" aria-labelledby="stack-details-title">
        <header class="dk-panel__head">
            <h2 id="stack-details-title" class="dk-panel__title">{{ $t("details") }}</h2>
        </header>
        <dl class="details dk-panel__body">
            <div v-for="item in items" :key="item.label" class="details__item">
                <dt>{{ item.label }}</dt>
                <dd>{{ item.value }}</dd>
            </div>
        </dl>
    </section>
</template>

<script setup lang="ts">
/** Facts about the stack, read from its compose.yaml and .env */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useStackContext } from "./context";

const ctx = useStackContext();
const { t } = useI18n();

const RESTART_POLICY_KEYS: Record<string, string> = {
    "no": "restartPolicyNo",
    "always": "restartPolicyAlways",
    "unless-stopped": "restartPolicyUnlessStopped",
    "on-failure": "restartPolicyOnFailure",
};

/**
 * A restart policy in words: "unless-stopped" → "Unless Stopped"
 * @param policy As compose writes it
 * @returns Label
 */
function restartPolicyLabel(policy: string): string {
    const key = RESTART_POLICY_KEYS[policy.split(":")[0]];
    return key ? t(key) + (policy.includes(":") ? ` (${policy.split(":")[1]})` : "") : policy;
}

/** A volume entry that mounts a host path rather than a named volume */
const isBindMount = (volume: unknown) => {
    const source = typeof volume === "string" ? volume.split(":")[0] : (volume as { type?: string })?.type === "bind" ? "/" : "";
    return /^[./~$]/.test(source);
};

const items = computed(() => {
    const config = ctx.envsubstJSONConfig;
    const services = Object.values(config.services ?? {}) as Record<string, unknown>[];

    const hasEnv = (ctx.stack.composeENV ?? "").split("\n").some(line => /^\s*[^#\s]/.test(line));

    const networks = new Set<string>(Object.keys(config.networks ?? {}));
    for (const service of services) {
        const list = service.networks;
        for (const name of Array.isArray(list) ? list : Object.keys(list ?? {})) {
            networks.add(String(name));
        }
    }

    const volumes = services.flatMap(service => Array.isArray(service.volumes) ? service.volumes : []);
    const bind = volumes.filter(isBindMount).length;
    const named = Object.keys(config.volumes ?? {}).length;

    const restart = [ ...new Set(services.map(service => String(service.restart ?? "no"))) ];

    return [
        {
            label: t("composeFile"),
            value: (ctx.stack.composeFileName || "compose.yaml") + (hasEnv ? " + .env" : ""),
        },
        {
            label: t("network", 2),
            value: networks.size > 0 ? [ ...networks ].join(", ") : "default",
        },
        {
            label: t("volume", 2),
            value: t("volumeSummary", [ bind, named ]),
        },
        {
            label: t("restartPolicy"),
            value: restart.length > 0 ? restart.map(restartPolicyLabel).join(", ") : "—",
        },
    ];
});
</script>

<style scoped lang="scss">
.details {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: var(--dk-space-4) var(--dk-space-6);
    margin: 0;
}

.details__item {
    min-width: 0;

    dt {
        margin-bottom: var(--dk-space-1);
        color: var(--dk-color-text-muted);
        font-size: var(--dk-font-size-xs);
        font-weight: 500;
    }

    dd {
        margin: 0;
        overflow-wrap: anywhere;
        color: var(--dk-color-text-strong);
        font-size: var(--dk-font-size-md);
    }
}
</style>
