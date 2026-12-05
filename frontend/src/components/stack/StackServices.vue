<template>
    <section class="dk-panel mb-4" aria-labelledby="stack-services-title">
        <header class="dk-panel__head">
            <h2 id="stack-services-title" class="dk-panel__title">
                {{ $tc("container", 2) }} <span class="dk-panel__count">{{ rows.length }}</span>
            </h2>
            <span class="dk-panel__hint">{{ $t("liveEvery5s") }}</span>
        </header>

        <p v-if="rows.length === 0" class="dk-panel__empty">{{ $t("noServices") }}</p>

        <!-- Desktop: table -->
        <table v-else-if="!$root.isMobile" class="services">
            <thead>
                <tr>
                    <th scope="col">{{ $t("service") }}</th>
                    <th scope="col">{{ $t("Status") }}</th>
                    <th scope="col">{{ $tc("port", 2) }}</th>
                    <th scope="col">{{ $t("CPU") }}</th>
                    <th scope="col">{{ $t("memory") }}</th>
                    <th scope="col"><span class="visually-hidden">{{ $t("actions") }}</span></th>
                </tr>
            </thead>
            <tbody>
                <template v-for="item in rows" :key="item.name">
                    <tr :class="{ expanded: expanded[item.name] }">
                        <th scope="row" class="services__name">
                            <span class="services__service">{{ item.name }}</span>
                            <span class="services__image">{{ item.image }}</span>
                        </th>
                        <td>
                            <DkStatus :state="item.state ?? 'created'" :label="item.state ? undefined : $t('notCreated')" pill />
                            <span v-if="item.containers > 1" class="services__replicas" :title="$t('containerCount', [ item.containers ])">×{{ item.containers }}</span>
                        </td>
                        <td class="services__ports">
                            <a v-for="port in item.ports" :key="port.display" :href="port.url" target="_blank" rel="noopener">{{ port.display }}</a>
                            <span v-if="item.ports.length === 0" class="services__none">—</span>
                        </td>
                        <td>
                            <div v-if="item.cpu !== undefined" class="services__cpu">
                                <span class="services__bar" aria-hidden="true"><span :style="{ width: Math.min(item.cpu, 100) + '%' }" /></span>
                                <span>{{ item.cpu.toFixed(1) }}%</span>
                            </div>
                            <span v-else class="services__none">—</span>
                        </td>
                        <td>
                            <span v-if="item.memory">{{ item.memory }}</span>
                            <span v-else class="services__none">—</span>
                        </td>
                        <td class="services__actions">
                            <ServiceActions :row="item" />
                            <DkButton
                                v-if="item.stats.length > 0"
                                size="sm"
                                variant="outline-neutral"
                                :icon="expanded[item.name] ? 'chevron-up' : 'chevron-down'"
                                :aria-label="$t('Show details')"
                                :title="$t('Show details')"
                                :aria-expanded="expanded[item.name] ? 'true' : 'false'"
                                @click="expanded[item.name] = !expanded[item.name]"
                            />
                        </td>
                    </tr>
                    <tr v-if="expanded[item.name]" class="services__details">
                        <td colspan="6">
                            <DockerStat v-for="stat in item.stats" :key="stat.Name" :stat="stat" />
                        </td>
                    </tr>
                </template>
            </tbody>
        </table>

        <!-- Mobile: one card per service, its actions in a menu -->
        <ul v-else class="service-cards">
            <li v-for="item in rows" :key="item.name" class="service-card">
                <div class="service-card__top">
                    <span class="services__service">{{ item.name }}</span>
                    <DkStatus :state="item.state ?? 'created'" :label="item.state ? undefined : $t('notCreated')" pill />
                    <DkMenu align="end" size="sm" icon="ellipsis" :aria-label="$t('serviceActions', [ item.name ])" class="service-card__menu">
                        <DkMenuItem icon="align-left" @click="ctx.showTab('logs', { service: item.name })">{{ $t("logs") }}</DkMenuItem>
                        <template v-if="isRunning(item)">
                            <DkMenuItem icon="terminal" @click="ctx.showTab('terminal', { service: item.name })">{{ $t("shell") }}</DkMenuItem>
                            <DkMenuItem icon="rotate" :disabled="ctx.processing" @click="ctx.restartService(item.name)">{{ $t("restartStack") }}</DkMenuItem>
                            <DkMenuItem icon="stop" :disabled="ctx.processing" @click="ctx.stopService(item.name)">{{ $t("stopStack") }}</DkMenuItem>
                        </template>
                        <DkMenuItem v-else icon="play" :disabled="ctx.processing" @click="ctx.startService(item.name)">{{ $t("startStack") }}</DkMenuItem>
                    </DkMenu>
                </div>
                <div class="service-card__stats">
                    <span>{{ $t("CPU") }} <b>{{ item.cpu !== undefined ? item.cpu.toFixed(1) + "%" : "—" }}</b></span>
                    <span>{{ $t("memoryAbbreviated") }} <b>{{ item.memory || "—" }}</b></span>
                    <span class="service-card__ports">
                        <a v-for="port in item.ports" :key="port.display" :href="port.url" target="_blank" rel="noopener">{{ port.display }}</a>
                    </span>
                </div>
            </li>
        </ul>
    </section>
</template>

<script setup lang="ts">
/**
 * The stack's services with their live state, ports, CPU and memory, and
 * per-service actions. A table on desktop, cards on phones.
 */
import { computed, defineComponent, getCurrentInstance, h, reactive } from "vue";
import type { PropType } from "vue";
import { useI18n } from "vue-i18n";
import DkButton from "../ui/DkButton.vue";
import DkMenu from "../ui/DkMenu.vue";
import DkMenuItem from "../ui/DkMenuItem.vue";
import DkStatus from "../ui/DkStatus.vue";
import DockerStat from "../DockerStat.vue";
import { parseDockerPort } from "../../../../common/util-common";
import { useStackContext } from "./context";
import { cpuPercent, isUp, memoryUsed, serviceContainers, serviceState, serviceStats } from "./services";
import type { ContainerStats } from "./services";

interface ServiceRow {
    name: string;
    image: string;
    state: string | undefined;
    up: boolean;
    containers: number;
    ports: { display: string; url: string }[];
    stats: ContainerStats[];
    cpu: number | undefined;
    memory: string;
}

const ctx = useStackContext();
const { t } = useI18n();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

/** Services whose stats row is open */
const expanded = reactive<Record<string, boolean>>({});

/**
 * Port as a display text and a link on the stack's host
 * @param port Port from compose.yaml
 * @returns Display text and URL
 */
function parsePort(port: string | number) {
    const hostname = ctx.stack.endpoint ? (ctx.stack as { primaryHostname?: string }).primaryHostname : (root.info.primaryHostname || location.hostname);
    return parseDockerPort(String(port), hostname);
}

const rows = computed<ServiceRow[]>(() => {
    const services = ctx.envsubstJSONConfig.services ?? {};
    return Object.keys(ctx.jsonConfig.services ?? {}).map((name) => {
        const service = services[name] ?? {};
        const state = serviceState(ctx.serviceStatusList, name);
        const stats = serviceStats(ctx.serviceStatusList, ctx.dockerStats, name);
        const image = service.image ? (service.image.includes(":") ? service.image : `${service.image}:latest`) : "";
        return {
            name,
            image,
            state,
            up: isUp(state),
            containers: serviceContainers(ctx.serviceStatusList, name).length,
            ports: (Array.isArray(service.ports) ? service.ports : []).map(parsePort),
            stats,
            cpu: cpuPercent(stats),
            memory: stats.length > 0 ? memoryUsed(stats[0]) : "",
        };
    });
});

/**
 * Whether the service's containers run (also unhealthy or starting ones)
 * @param row Service row
 * @returns Running
 */
function isRunning(row: ServiceRow) {
    return row.up || row.state === "unhealthy" || row.state === "starting";
}

/** Icon buttons for one service: shell, restart, stop or start */
const ServiceActions = defineComponent({
    props: {
        row: {
            type: Object as PropType<ServiceRow>,
            required: true,
        },
    },
    setup(props) {
        const button = (icon: string, label: string, onClick: () => void, disabled = ctx.processing) => h(DkButton, {
            size: "sm",
            variant: "outline-neutral",
            icon,
            disabled,
            title: label,
            "aria-label": label,
            onClick,
        });
        return () => {
            const { name } = props.row;
            // Logs also for a stopped container: why it stopped is in there
            const buttons = [ button("align-left", t("logsOfService", [ name ]), () => ctx.showTab("logs", { service: name }), false) ];
            if (isRunning(props.row)) {
                buttons.push(button("terminal", t("openShellIn", [ name ]), () => ctx.showTab("terminal", { service: name }), false));
                buttons.push(button("rotate", t("restartServiceName", [ name ]), () => ctx.restartService(name)));
                buttons.push(button("stop", t("stopServiceName", [ name ]), () => ctx.stopService(name)));
            } else {
                buttons.push(button("play", t("startServiceName", [ name ]), () => ctx.startService(name)));
            }
            return h("div", { class: "service-actions" }, buttons);
        };
    },
});
</script>

<style scoped lang="scss">
.services {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--dk-font-size-md);

    th,
    td {
        padding: var(--dk-space-3) var(--dk-space-4);
        border-top: 1px solid var(--dk-color-border);
        vertical-align: middle;
        text-align: left;
    }

    thead th {
        padding-top: var(--dk-space-2);
        padding-bottom: var(--dk-space-2);
        color: var(--dk-color-text-muted);
        font-size: var(--dk-font-size-xs);
        font-weight: 500;
    }

    tbody tr:not(.services__details):hover {
        background-color: var(--dk-color-hover);
    }
}

.services__name {
    font-weight: normal;
}

.services__service {
    display: block;
    color: var(--dk-color-text-strong);
    font-weight: 600;
}

.services__image {
    display: block;
    max-width: 32ch;
    overflow: hidden;
    color: var(--dk-color-text-muted);
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-xs);
    text-overflow: ellipsis;
    white-space: nowrap;
}

.services__replicas {
    margin-left: var(--dk-space-2);
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.services__ports a {
    display: block;
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-sm);
}

.services__none {
    color: var(--dk-color-text-faint);
}

.services__cpu {
    display: flex;
    align-items: center;
    gap: var(--dk-space-2);
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-sm);
    white-space: nowrap;
}

.services__bar {
    display: inline-block;
    width: 56px;
    height: 4px;
    border-radius: 2px;
    background-color: var(--dk-color-border);
    overflow: hidden;

    span {
        display: block;
        min-width: 2px;
        height: 100%;
        background-color: var(--dk-color-accent);
    }
}

.services__actions {
    width: 1%;
    white-space: nowrap;

    > * {
        vertical-align: middle;
    }
}

.services__details td {
    border-top: 0;
    padding-top: 0;

    > * + * {
        margin-top: var(--dk-space-3);
    }
}

:deep(.service-actions) {
    display: inline-flex;
    gap: var(--dk-space-1);
    margin-right: var(--dk-space-1);
}

.service-cards {
    display: flex;
    flex-direction: column;
    gap: var(--dk-space-2);
    margin: 0;
    padding: 0 var(--dk-space-3) var(--dk-space-3);
    list-style: none;
}

.service-card {
    padding: var(--dk-space-2) var(--dk-space-2) var(--dk-space-3) var(--dk-space-3);
    border: 1px solid var(--dk-color-border);
    border-radius: var(--dk-radius-md);
}

.service-card__top {
    display: flex;
    align-items: center;
    gap: var(--dk-space-2);

    .services__service {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
}

.service-card__menu :deep(.dropdown-toggle) {
    min-width: 44px;
    min-height: 44px;
    border: 0;
    background: transparent;

    &::after {
        display: none;
    }
}

.service-card__stats {
    display: flex;
    gap: var(--dk-space-4);
    padding-right: var(--dk-space-2);
    color: var(--dk-color-text-muted);
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-xs);

    b {
        color: var(--dk-color-text);
        font-weight: 500;
    }
}

.service-card__ports {
    display: flex;
    flex: 1;
    justify-content: flex-end;
    gap: var(--dk-space-2);
}
</style>
