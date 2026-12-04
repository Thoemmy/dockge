<template>
    <transition name="slide-fade" appear>
        <div>
            <router-link v-if="$root.isMobile" to="/stacks" class="mobile-back">
                <font-awesome-icon icon="chevron-left" /> {{ $t("stacks") }}
            </router-link>

            <StackHeader />

            <StackToolbar v-if="stack.isManagedByDockge" />

            <StackUrls />

            <!-- Progress Terminal -->
            <transition name="slide-fade" appear>
                <Terminal
                    v-show="showProgressTerminal"
                    ref="progressTerminal"
                    class="mb-3 terminal"
                    :name="terminalName"
                    :endpoint="endpoint"
                    :rows="progressTerminalRows"
                    @has-data="showProgressTerminal = true; submitted = true;"
                ></Terminal>
            </transition>

            <!-- Mobile: one section at a time -->
            <div v-if="$root.isMobile && stack.isManagedByDockge" class="mobile-sections mb-3" role="group" :aria-label="$t('Navigation')">
                <button
                    v-for="section in mobileSections"
                    :key="section.value"
                    type="button"
                    class="mobile-sections__item"
                    :class="{ active: currentMobileSection === section.value }"
                    :aria-pressed="currentMobileSection === section.value"
                    @click="mobileSection = section.value"
                >
                    {{ section.label }}
                </button>
            </div>

            <div v-if="stack.isManagedByDockge" class="row">
                <div class="col-lg-6">
                    <div v-show="showSection('services')">
                        <StackGeneralForm v-if="isAdd" />

                        <StackContainerList />

                        <StackExtraUrls v-if="isEditMode" />
                    </div>

                    <!-- Combined Terminal Output -->
                    <div v-show="!isEditMode && showSection('terminal')">
                        <h4 class="mb-3">{{ $t("terminal") }}</h4>
                        <Terminal
                            ref="combinedTerminal"
                            class="mb-3 terminal"
                            :name="combinedTerminalName"
                            :endpoint="endpoint"
                            :rows="combinedTerminalRows"
                            :cols="combinedTerminalCols"
                            style="height: 315px;"
                        ></Terminal>
                    </div>
                </div>
                <div v-show="showSection('compose')" class="col-lg-6">
                    <StackEditors />

                    <StackNetworks v-if="isEditMode" />
                </div>
            </div>

            <div v-if="!stack.isManagedByDockge && !processing">
                {{ $t("stackNotManagedByDockgeMsg") }}
            </div>
        </div>
    </transition>
</template>

<script>
import {
    COMBINED_TERMINAL_COLS,
    COMBINED_TERMINAL_ROWS,
    copyYAMLComments, envsubstYAML,
    getCombinedTerminalName,
    getComposeTerminalName,
    PROGRESS_TERMINAL_ROWS,
    RUNNING
} from "../../../common/util-common";
import { parseDocument, Document } from "yaml";
import StackHeader from "../components/stack/StackHeader.vue";
import StackToolbar from "../components/stack/StackToolbar.vue";
import StackUrls from "../components/stack/StackUrls.vue";
import StackGeneralForm from "../components/stack/StackGeneralForm.vue";
import StackContainerList from "../components/stack/StackContainerList.vue";
import StackExtraUrls from "../components/stack/StackExtraUrls.vue";
import StackEditors from "../components/stack/StackEditors.vue";
import StackNetworks from "../components/stack/StackNetworks.vue";
import { STACK_CONTEXT, createStackContext } from "../components/stack/context";
import { registerCommands } from "../components/palette/commands";
import dotenv from "dotenv";
import { ref } from "vue";

const template = `
services:
  nginx:
    image: nginx:latest
    restart: unless-stopped
    ports:
      - "8080:80"
`;
const envDefault = "# VARIABLE=value #comment";

let yamlErrorTimeout = null;

let serviceStatusTimeout = null;
let dockerStatsTimeout = null;

export default {
    components: {
        StackHeader,
        StackToolbar,
        StackUrls,
        StackGeneralForm,
        StackContainerList,
        StackExtraUrls,
        StackEditors,
        StackNetworks,
    },
    provide() {
        // Shared state for the section components, see components/stack/context.ts
        return {
            [STACK_CONTEXT]: createStackContext(this),
        };
    },
    beforeRouteUpdate(to, from, next) {
        this.exitConfirm(next);
    },
    beforeRouteLeave(to, from, next) {
        this.exitConfirm(next);
    },
    setup() {
        // Set by the code editors (StackEditors) through the stack context
        const editorFocus = ref(false);
        return { editorFocus };
    },
    yamlDoc: null,  // For keeping the yaml comments
    data() {
        return {
            jsonConfig: {},
            envsubstJSONConfig: {},
            yamlError: "",
            processing: true,
            showProgressTerminal: false,
            progressTerminalRows: PROGRESS_TERMINAL_ROWS,
            combinedTerminalRows: COMBINED_TERMINAL_ROWS,
            combinedTerminalCols: COMBINED_TERMINAL_COLS,
            stack: {

            },
            serviceStatusList: {},
            dockerStats: {},
            isEditMode: false,
            submitted: false,
            stopServiceStatusTimeout: false,
            stopDockerStatsTimeout: false,
            /** Section shown on mobile: services, terminal or compose */
            mobileSection: "services",
        };
    },
    computed: {
        mobileSections() {
            const sections = [
                {
                    value: "services",
                    label: this.$tc("container", 2),
                },
                {
                    value: "terminal",
                    label: this.$t("terminal"),
                },
                {
                    value: "compose",
                    label: this.stack.composeFileName || "compose.yaml",
                },
            ];
            // The combined terminal is hidden while editing
            return this.isEditMode ? sections.filter(section => section.value !== "terminal") : sections;
        },

        currentMobileSection() {
            if (this.mobileSections.some(section => section.value === this.mobileSection)) {
                return this.mobileSection;
            }
            return "services";
        },

        endpointDisplay() {
            return this.$root.endpointDisplayFunction(this.endpoint);
        },

        isAdd() {
            return this.$route.path === "/compose" && !this.submitted;
        },

        /**
         * Get the stack from the global stack list, because it may contain more real-time data like status
         * @return {*}
         */
        globalStack() {
            return this.$root.completeStackList[this.stack.name + "_" + this.endpoint];
        },

        status() {
            return this.globalStack?.status;
        },

        active() {
            return this.status === RUNNING;
        },

        terminalName() {
            if (!this.stack.name) {
                return "";
            }
            return getComposeTerminalName(this.endpoint, this.stack.name);
        },

        combinedTerminalName() {
            if (!this.stack.name) {
                return "";
            }
            return getCombinedTerminalName(this.endpoint, this.stack.name);
        },

        networks() {
            return this.jsonConfig.networks;
        },

        endpoint() {
            return this.stack.endpoint || this.$route.params.endpoint || "";
        },

        url() {
            if (this.stack.endpoint) {
                return `/compose/${this.stack.name}/${this.stack.endpoint}`;
            } else {
                return `/compose/${this.stack.name}`;
            }
        },
    },
    watch: {
        "stack.composeYAML": {
            handler() {
                if (this.editorFocus) {
                    console.debug("yaml code changed");
                    this.yamlCodeChange();
                }
            },
            deep: true,
        },

        "stack.composeENV": {
            handler() {
                if (this.editorFocus) {
                    console.debug("env code changed");
                    this.yamlCodeChange();
                }
            },
            deep: true,
        },

        jsonConfig: {
            handler() {
                if (!this.editorFocus) {
                    console.debug("jsonConfig changed");

                    let doc = new Document(this.jsonConfig);

                    // Stick back the yaml comments
                    if (this.yamlDoc) {
                        copyYAMLComments(doc, this.yamlDoc);
                    }

                    this.stack.composeYAML = doc.toString();
                    this.yamlDoc = doc;
                }
            },
            deep: true,
        },

        $route(to, from) {

        }
    },
    mounted() {
        if (this.isAdd) {
            this.processing = false;
            this.isEditMode = true;

            let composeYAML;
            let composeENV;

            if (this.$root.composeTemplate) {
                composeYAML = this.$root.composeTemplate;
                this.$root.composeTemplate = "";
            } else {
                composeYAML = template;
            }
            if (this.$root.envTemplate) {
                composeENV = this.$root.envTemplate;
                this.$root.envTemplate = "";
            } else {
                composeENV = envDefault;
            }

            // Default Values
            this.stack = {
                name: "",
                composeYAML,
                composeENV,
                isManagedByDockge: true,
                endpoint: "",
            };

            this.yamlCodeChange();

        } else {
            this.stack.name = this.$route.params.stackName;
            this.loadStack();
        }

        this.requestServiceStatus();
        this.requestDockerStats();

        this.unregisterCommands = registerCommands(() => this.paletteCommands());
    },
    unmounted() {
        this.unregisterCommands?.();
    },
    methods: {
        /**
         * Whether a section is visible: always on desktop, one at a time on mobile
         * @param {string} section services, terminal or compose
         * @returns {boolean} Visible
         */
        showSection(section) {
            return !this.$root.isMobile || this.currentMobileSection === section;
        },

        /**
         * Actions for the command palette, matching the toolbar
         * @returns {object[]} Commands, see components/palette/commands.ts
         */
        paletteCommands() {
            if (!this.stack.isManagedByDockge || this.processing) {
                return [];
            }

            const hint = this.stack.name;
            const command = (id, label, icon, run) => ({
                id: `stack:${id}`,
                section: "actions",
                label,
                hint,
                icon,
                run,
            });

            if (this.isEditMode) {
                return [
                    command("deploy", this.$t("deployStack"), "rocket", this.deployStack),
                    command("save", this.$t("saveStackDraft"), "save", this.saveStack),
                    ...(this.isAdd ? [] : [ command("discard", this.$t("discardStack"), "undo", this.discardStack) ]),
                ];
            }

            const commands = [ command("edit", this.$t("editStack"), "pen", this.enableEditMode) ];
            if (this.active) {
                commands.push(command("restart", this.$t("restartStack"), "rotate", this.restartStack));
            } else {
                commands.push(command("start", this.$t("startStack"), "play", this.startStack));
            }
            commands.push(command("update", this.$t("updateStack"), "cloud-arrow-down", this.updateStack));
            if (this.active) {
                commands.push(command("stop", this.$t("stopStack"), "stop", this.stopStack));
            }
            commands.push(command("down", this.$t("downStack"), "stop", this.downStack));

            if (this.active) {
                for (const serviceName of Object.keys(this.jsonConfig.services ?? {})) {
                    commands.push(command(`restart-service:${serviceName}`, this.$t("paletteRestartService", [ serviceName ]), "rotate", () => this.restartService(serviceName)));
                }
            }
            return commands;
        },

        startServiceStatusTimeout() {
            clearTimeout(serviceStatusTimeout);
            serviceStatusTimeout = setTimeout(async () => {
                this.requestServiceStatus();
            }, 5000);
        },

        startDockerStatsTimeout() {
            clearTimeout(dockerStatsTimeout);
            dockerStatsTimeout = setTimeout(async () => {
                this.requestDockerStats();
            }, 5000);
        },

        requestServiceStatus() {
            // Do not request if it is add mode
            if (this.isAdd) {
                return;
            }

            this.$root.emitAgent(this.endpoint, "serviceStatusList", this.stack.name, (res) => {
                if (res.ok) {
                    this.serviceStatusList = res.serviceStatusList;
                }
                if (!this.stopServiceStatusTimeout) {
                    this.startServiceStatusTimeout();
                }
            });
        },

        requestDockerStats() {
            this.$root.emitAgent(this.endpoint, "dockerStats", (res) => {
                if (res.ok) {
                    this.dockerStats = res.dockerStats;
                }
                if (!this.stopDockerStatsTimeout) {
                    this.startDockerStatsTimeout();
                }
            });
        },

        exitConfirm(next) {
            if (this.isEditMode) {
                if (confirm(this.$t("confirmLeaveStack"))) {
                    this.exitAction();
                    next();
                } else {
                    next(false);
                }
            } else {
                this.exitAction();
                next();
            }
        },

        exitAction() {
            console.log("exitAction");
            this.stopServiceStatusTimeout = true;
            this.stopDockerStatsTimeout = true;
            clearTimeout(serviceStatusTimeout);
            clearTimeout(dockerStatsTimeout);

            // Leave Combined Terminal
            console.debug("leaveCombinedTerminal", this.endpoint, this.stack.name);
            this.$root.emitAgent(this.endpoint, "leaveCombinedTerminal", this.stack.name, () => {});
        },

        bindTerminal() {
            this.$refs.progressTerminal?.bind(this.endpoint, this.terminalName);
        },

        loadStack() {
            this.processing = true;
            this.$root.emitAgent(this.endpoint, "getStack", this.stack.name, (res) => {
                if (res.ok) {
                    this.stack = res.stack;
                    this.yamlCodeChange();
                    this.processing = false;
                    this.bindTerminal();
                } else {
                    this.$root.toastRes(res);
                }
            });
        },

        deployStack() {
            this.processing = true;

            if (!this.jsonConfig.services) {
                this.$root.toastError("No services found in compose.yaml");
                this.processing = false;
                return;
            }

            // Check if services is object
            if (typeof this.jsonConfig.services !== "object") {
                this.$root.toastError("Services must be an object");
                this.processing = false;
                return;
            }

            let serviceNameList = Object.keys(this.jsonConfig.services);

            // Set the stack name if empty, use the first container name
            if (!this.stack.name && serviceNameList.length > 0) {
                let serviceName = serviceNameList[0];
                let service = this.jsonConfig.services[serviceName];

                if (service && service.container_name) {
                    this.stack.name = service.container_name;
                } else {
                    this.stack.name = serviceName;
                }
            }

            this.bindTerminal();

            this.$root.emitAgent(this.stack.endpoint, "deployStack", this.stack.name, this.stack.composeYAML, this.stack.composeENV, this.isAdd, (res) => {
                this.processing = false;
                this.$root.toastRes(res);

                if (res.ok) {
                    this.isEditMode = false;
                    this.$router.push(this.url);
                }
            });
        },

        saveStack() {
            this.processing = true;

            this.$root.emitAgent(this.stack.endpoint, "saveStack", this.stack.name, this.stack.composeYAML, this.stack.composeENV, this.isAdd, (res) => {
                this.processing = false;
                this.$root.toastRes(res);

                if (res.ok) {
                    this.isEditMode = false;
                    this.$router.push(this.url);
                }
            });
        },

        startStack() {
            this.processing = true;

            this.$root.emitAgent(this.endpoint, "startStack", this.stack.name, (res) => {
                this.processing = false;
                this.$root.toastRes(res);
            });
        },

        stopStack() {
            this.processing = true;

            this.$root.emitAgent(this.endpoint, "stopStack", this.stack.name, (res) => {
                this.processing = false;
                this.$root.toastRes(res);
            });
        },

        downStack() {
            this.processing = true;

            this.$root.emitAgent(this.endpoint, "downStack", this.stack.name, (res) => {
                this.processing = false;
                this.$root.toastRes(res);
            });
        },

        restartStack() {
            this.processing = true;

            this.$root.emitAgent(this.endpoint, "restartStack", this.stack.name, (res) => {
                this.processing = false;
                this.$root.toastRes(res);
            });
        },

        updateStack() {
            this.processing = true;

            this.$root.emitAgent(this.endpoint, "updateStack", this.stack.name, (res) => {
                this.processing = false;
                this.$root.toastRes(res);
            });
        },

        deleteStack() {
            this.$root.emitAgent(this.endpoint, "deleteStack", this.stack.name, (res) => {
                this.$root.toastRes(res);
                if (res.ok) {
                    this.$router.push("/");
                }
            });
        },

        discardStack() {
            this.loadStack();
            this.isEditMode = false;
        },

        yamlToJSON(yaml) {
            let doc = parseDocument(yaml);
            if (doc.errors.length > 0) {
                throw doc.errors[0];
            }

            const config = doc.toJS() ?? {};

            // Check data types
            // "services" must be an object
            if (!config.services) {
                config.services = {};
            }

            if (Array.isArray(config.services) || typeof config.services !== "object") {
                throw new Error("Services must be an object");
            }

            return {
                config,
                doc,
            };
        },

        yamlCodeChange() {
            try {
                let { config, doc } = this.yamlToJSON(this.stack.composeYAML);

                this.yamlDoc = doc;
                this.jsonConfig = config;

                let env = dotenv.parse(this.stack.composeENV);
                let envYAML = envsubstYAML(this.stack.composeYAML, env);
                this.envsubstJSONConfig = this.yamlToJSON(envYAML).config;

                clearTimeout(yamlErrorTimeout);
                this.yamlError = "";
            } catch (e) {
                clearTimeout(yamlErrorTimeout);

                if (this.yamlError) {
                    this.yamlError = e.message;

                } else {
                    yamlErrorTimeout = setTimeout(() => {
                        this.yamlError = e.message;
                    }, 3000);
                }
            }
        },

        enableEditMode() {
            this.isEditMode = true;
        },

        stackNameToLowercase() {
            this.stack.name = this.stack?.name?.toLowerCase();
        },

        startService(serviceName) {
            this.processing = true;

            this.$root.emitAgent(this.endpoint, "startService", this.stack.name, serviceName, (res) => {
                this.processing = false;
                this.$root.toastRes(res);

                if (res.ok) {
                    this.requestServiceStatus(); // Refresh service status
                }
            });
        },

        stopService(serviceName) {
            this.processing = true;

            this.$root.emitAgent(this.endpoint, "stopService", this.stack.name, serviceName, (res) => {
                this.processing = false;
                this.$root.toastRes(res);

                if (res.ok) {
                    this.requestServiceStatus(); // Refresh service status
                }
            });
        },

        restartService(serviceName) {
            this.processing = true;

            this.$root.emitAgent(this.endpoint, "restartService", this.stack.name, serviceName, (res) => {
                this.processing = false;
                this.$root.toastRes(res);

                if (res.ok) {
                    this.requestServiceStatus(); // Refresh service status
                }
            });
        },
    }
};
</script>

<style scoped lang="scss">
.mobile-back {
    display: inline-flex;
    align-items: center;
    gap: var(--dk-space-1);
    margin-bottom: var(--dk-space-2);
    text-decoration: none;
}

.mobile-sections {
    display: flex;
    padding: 3px;
    border-radius: var(--dk-radius-pill);
    background-color: var(--dk-color-surface-sunken);
}

.mobile-sections__item {
    flex: 1;
    min-width: 0;
    padding: var(--dk-space-2) var(--dk-space-2);
    border: 0;
    border-radius: var(--dk-radius-pill);
    background: transparent;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-sm);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;

    &.active {
        background-color: var(--dk-color-surface);
        color: var(--dk-color-text-strong);
        box-shadow: var(--dk-shadow-card);
    }
}

.terminal {
    height: 200px;
}
</style>
