<template>
    <div :class="classes">
        <div v-if="! $root.socketIO.connected && ! $root.socketIO.firstConnect" class="lost-connection">
            <div class="container-fluid">
                {{ $root.socketIO.connectionErrorMsg }}
                <div v-if="$root.socketIO.showReverseProxyGuide">
                    {{ $t("reverseProxyMsg1") }} <a href="https://github.com/louislam/uptime-kuma/wiki/Reverse-Proxy" target="_blank">{{ $t("reverseProxyMsg2") }}</a>
                </div>
            </div>
        </div>

        <!-- Desktop header -->
        <header v-if="! $root.isMobile" class="d-flex flex-wrap justify-content-center py-3 mb-3 border-bottom">
            <router-link to="/" class="d-flex align-items-center mb-3 mb-md-0 me-md-auto text-dark text-decoration-none">
                <object class="bi me-2 ms-4" width="40" height="40" data="/icon.svg" />
                <span class="fs-4 title">Dockge</span>
            </router-link>

            <button v-if="$root.loggedIn" type="button" class="palette-trigger me-3" :aria-label="$t('commandPalette')" @click="openPalette">
                <font-awesome-icon icon="search" aria-hidden="true" />
                <span class="palette-trigger__text">{{ $t("search") }}</span>
                <kbd class="palette-trigger__kbd" aria-hidden="true">{{ shortcutLabel }}</kbd>
            </button>

            <DkButton v-if="hasNewVersion" href="https://github.com/louislam/dockge/releases" target="_blank" variant="warning" icon="arrow-alt-circle-up" class="me-3">
                {{ $t("newUpdate") }}
            </DkButton>

            <ul class="nav nav-pills">
                <li v-if="$root.loggedIn" class="nav-item me-2">
                    <router-link to="/" class="nav-link">
                        <font-awesome-icon icon="home" /> {{ $t("home") }}
                    </router-link>
                </li>

                <li v-if="$root.loggedIn" class="nav-item me-2">
                    <router-link to="/console" class="nav-link">
                        <font-awesome-icon icon="terminal" /> {{ $t("console") }}
                    </router-link>
                </li>

                <li v-if="$root.loggedIn" class="nav-item">
                    <DkMenu class="dropdown-profile-pic" align="end" :aria-label="$t('Settings')">
                        <template #trigger="{ attrs, toggle }">
                            <button type="button" class="nav-link" v-bind="attrs" :aria-label="$root.username ?? $t('Settings')" @click="toggle">
                                <span class="profile-pic" aria-hidden="true">{{ $root.usernameFirstChar }}</span>
                                <font-awesome-icon icon="angle-down" aria-hidden="true" />
                            </button>
                        </template>

                        <!-- Username -->
                        <li role="none">
                            <i18n-t v-if="$root.username != null" tag="span" keypath="signedInDisp" class="dropdown-item-text">
                                <strong>{{ $root.username }}</strong>
                            </i18n-t>
                            <span v-if="$root.username == null" class="dropdown-item-text">{{ $t("signedInDispDisabled") }}</span>
                        </li>

                        <DkMenuDivider />

                        <DkMenuItem icon="arrows-rotate" @click="scanFolder">
                            {{ $t("scanFolder") }}
                        </DkMenuItem>

                        <DkMenuItem to="/settings/general" icon="cog" :active="$route.path.includes('settings')">
                            {{ $t("Settings") }}
                        </DkMenuItem>

                        <DkMenuItem icon="sign-out-alt" @click="$root.logout">
                            {{ $t("Logout") }}
                        </DkMenuItem>
                    </DkMenu>
                </li>
            </ul>
        </header>

        <!-- Mobile header -->
        <header v-else class="mobile-header">
            <router-link to="/" class="mobile-header__brand text-decoration-none">
                <object width="28" height="28" data="/icon.svg" aria-hidden="true" />
                <span class="title">Dockge</span>
            </router-link>
            <button v-if="$root.loggedIn" type="button" class="mobile-header__search" :aria-label="$t('commandPalette')" @click="openPalette">
                <font-awesome-icon icon="search" />
            </button>
        </header>

        <main>
            <div v-if="$root.socketIO.connecting" class="container mt-5">
                <h4>{{ $t("connecting...") }}</h4>
            </div>

            <router-view v-if="$root.loggedIn" />
            <Login v-if="! $root.loggedIn && $root.allowLoginDialog" />
        </main>

        <!-- Mobile tab bar -->
        <nav v-if="$root.isMobile && $root.loggedIn" class="bottom-nav" :aria-label="$t('Navigation')">
            <router-link to="/stacks" :class="{ active: isStacksRoute }">
                <div><font-awesome-icon icon="layer-group" /></div>
                {{ $t("stacks") }}
            </router-link>
            <router-link to="/" active-class="dk-parent-active">
                <div><font-awesome-icon icon="home" /></div>
                {{ $t("home") }}
            </router-link>
            <router-link to="/console">
                <div><font-awesome-icon icon="terminal" /></div>
                {{ $t("console") }}
            </router-link>
            <router-link to="/settings">
                <div><font-awesome-icon icon="cog" /></div>
                {{ $t("Settings") }}
            </router-link>
        </nav>

        <CommandPalette v-if="$root.loggedIn" ref="palette" />
    </div>
</template>

<script>
import Login from "../components/Login.vue";
import CommandPalette from "../components/palette/CommandPalette.vue";
import DkButton from "../components/ui/DkButton.vue";
import DkMenu from "../components/ui/DkMenu.vue";
import DkMenuItem from "../components/ui/DkMenuItem.vue";
import DkMenuDivider from "../components/ui/DkMenuDivider.vue";
import { compareVersions } from "compare-versions";
import { ALL_ENDPOINTS } from "../../../common/util-common";

export default {

    components: {
        Login,
        CommandPalette,
        DkButton,
        DkMenu,
        DkMenuItem,
        DkMenuDivider,
    },

    data() {
        return {

        };
    },

    computed: {

        // Theme or Mobile
        classes() {
            const classes = {};
            classes[this.$root.theme] = true;
            classes["mobile"] = this.$root.isMobile;
            return classes;
        },

        /** The stack list and stack pages, for the mobile "Stacks" tab */
        isStacksRoute() {
            return this.$route.path === "/stacks" || this.$route.path.startsWith("/compose");
        },

        /** Shortcut shown on the search button */
        shortcutLabel() {
            return /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘K" : "Ctrl K";
        },

        hasNewVersion() {
            if (this.$root.info.latestVersion && this.$root.info.version) {
                return compareVersions(this.$root.info.latestVersion, this.$root.info.version) >= 1;
            } else {
                return false;
            }
        },

    },

    watch: {

    },

    mounted() {

    },

    beforeUnmount() {

    },

    methods: {
        openPalette() {
            this.$refs.palette?.open();
        },

        scanFolder() {
            this.$root.emitAgent(ALL_ENDPOINTS, "requestStackList", (res) => {
                this.$root.toastRes(res);
            });
        },
    },

};
</script>

<style lang="scss" scoped>
.nav-link {
    &.status-page {
        background-color: rgba(255, 255, 255, 0.1);
    }
}

.bottom-nav {
    z-index: var(--dk-z-nav);
    position: fixed;
    bottom: 0;
    height: calc(60px + env(safe-area-inset-bottom));
    width: 100%;
    left: 0;
    background-color: var(--dk-color-surface);
    box-shadow: var(--dk-shadow-nav);
    text-align: center;
    white-space: nowrap;
    padding: 0 10px env(safe-area-inset-bottom);

    a {
        text-align: center;
        width: 25%;
        display: inline-block;
        height: 100%;
        padding: 8px 10px 0;
        font-size: var(--dk-font-size-sm);
        color: var(--dk-color-text-muted);
        overflow: hidden;
        text-decoration: none;

        &.router-link-exact-active, &.active {
            color: var(--dk-color-accent);
            font-weight: bold;
        }

        div {
            font-size: var(--dk-font-size-lg);
        }
    }
}

main {
    min-height: calc(100vh - 160px);

    // Room for the tab bar
    .mobile & {
        padding-bottom: calc(76px + env(safe-area-inset-bottom));
    }
}

.palette-trigger {
    display: flex;
    align-items: center;
    gap: var(--dk-space-2);
    align-self: center;
    min-width: 200px;
    height: 40px; // same as the nav pills, so the header keeps its height
    padding: 0 0.6rem 0 1rem;
    border: 1px solid var(--dk-color-border);
    border-radius: var(--dk-radius-pill);
    background-color: var(--dk-color-surface-sunken);
    color: var(--dk-color-text-muted);
    transition: border-color var(--dk-duration);

    &:hover {
        border-color: var(--dk-color-border-strong);
    }
}

.palette-trigger .palette-trigger__text {
    margin-right: auto;
    color: inherit;
}

.palette-trigger__kbd {
    padding: 0 0.45em;
    border: 1px solid var(--dk-color-border-strong);
    border-radius: var(--dk-radius-xs);
    background: transparent;
    color: var(--dk-color-text-muted);
    font-family: var(--dk-font-sans);
    font-size: var(--dk-font-size-xs);
}

.mobile-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--dk-space-3) var(--dk-space-4);
    margin-bottom: var(--dk-space-3);
}

.mobile-header__brand {
    display: flex;
    align-items: center;
    gap: var(--dk-space-2);
    font-size: var(--dk-font-size-lg);

    object {
        pointer-events: none;
    }
}

.mobile-header__search {
    width: 40px;
    height: 40px;
    border: 0;
    border-radius: var(--dk-radius-pill);
    background-color: var(--dk-color-surface-sunken);
    color: var(--dk-color-text);
}

header {
    background-color: var(--dk-color-surface-header);

    span {
        color: var(--dk-color-text-strong);
    }

    .dark & {
        border-bottom-color: var(--dk-color-surface-header) !important;
    }
}

.title {
    font-weight: bold;
}

.nav {
    margin-right: 25px;
}

.lost-connection {
    padding: 5px;
    background-color: var(--dk-color-connection-lost);
    color: white;
    position: fixed;
    width: 100%;
    z-index: var(--dk-z-banner);
}

// Profile Pic Button with Dropdown
// The menu's inner elements belong to DkMenu, so they're reached with :deep()
.dropdown-profile-pic {
    user-select: none;

    .nav-link {
        cursor: pointer;
        display: flex;
        gap: 6px;
        align-items: center;
        background-color: rgba(200, 200, 200, 0.2);
        padding: 0.5rem 0.8rem;

        &:hover {
            background-color: rgba(255, 255, 255, 0.2);
        }
    }

    :deep(.dropdown-menu) {
        transition: all var(--dk-duration);
        padding-left: 0;
        padding-bottom: 0;
        margin-top: 8px !important;
        border-radius: var(--dk-radius-lg);
        overflow: hidden;

        .dropdown-divider {
            margin: 0;
            border-top: 1px solid rgba(0, 0, 0, 0.4);
            background-color: transparent;
        }

        .dropdown-item-text {
            font-size: var(--dk-font-size-md);
            padding-bottom: 0.7rem;
        }

        .dropdown-item {
            padding: 0.7rem 1rem;
        }
    }

    .profile-pic {
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        background-color: var(--dk-color-accent);
        width: 24px;
        height: 24px;
        margin-right: 5px;
        border-radius: var(--dk-radius-pill);
        font-weight: bold;
        font-size: 10px;
    }
}
</style>
