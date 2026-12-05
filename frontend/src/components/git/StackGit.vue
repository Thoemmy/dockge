<template>
    <section v-if="status" class="dk-panel stack-git" aria-labelledby="stack-git-title">
        <header class="dk-panel__head stack-git__head">
            <h2 id="stack-git-title" class="dk-panel__title">{{ $t("git") }}</h2>
            <GitStatePill :summary="status" />
            <span class="stack-git__checked">
                <template v-if="status.fetchedAt">{{ $t("checkedAgo", [ $t("timeAgo", [ ago(status.fetchedAt) ]) ]) }}</template>
            </span>
            <DkButton size="sm" variant="outline-neutral" icon="rotate" :loading="refreshing" :disabled="refreshing || ctx.processing" :title="$t('checkForChanges')" :aria-label="$t('checkForChanges')" @click="refresh" />
            <DkMenu align="end" size="sm" icon="ellipsis" :aria-label="$t('gitActions')">
                <DkMenuItem icon="link-slash" danger @click="showUnlink = true">{{ $t("unlinkFromGit") }}</DkMenuItem>
            </DkMenu>
        </header>

        <div class="dk-panel__body stack-git__body">
            <dl class="stack-git__facts">
                <div>
                    <dt>{{ $t("repository") }}</dt>
                    <dd><a :href="status.url" target="_blank" rel="noopener">{{ repoName(status.url) }}</a></dd>
                </div>
                <div>
                    <dt>{{ $t("branch") }}</dt>
                    <dd class="stack-git__mono">{{ status.branch }}</dd>
                </div>
                <div>
                    <dt>{{ $t("folder") }}</dt>
                    <dd class="stack-git__mono">{{ status.path || "/" }}</dd>
                </div>
                <div>
                    <dt>{{ $t("syncedCommit") }}</dt>
                    <dd>
                        <template v-if="status.syncedCommit">
                            <a :href="commitLink(status.url, status.syncedCommit)" target="_blank" rel="noopener" class="stack-git__mono">{{ status.syncedCommit.slice(0, 7) }}</a>
                            <span v-if="status.syncedAt" class="stack-git__muted"> · {{ $t("timeAgo", [ ago(status.syncedAt) ]) }}</span>
                        </template>
                        <span v-else class="stack-git__muted">{{ $t("neverSynced") }}</span>
                    </dd>
                </div>
            </dl>

            <p v-if="status.error" class="stack-git__note stack-git__note--error" role="status">
                <font-awesome-icon icon="triangle-exclamation" aria-hidden="true" /> {{ status.error }}
            </p>
            <p v-if="status.drift" class="stack-git__note stack-git__note--warn">
                <font-awesome-icon icon="pen" aria-hidden="true" /> {{ $t("gitDriftNote") }}
            </p>

            <div v-if="status.behind && status.newCommits.length > 0" class="stack-git__commits">
                <h3 class="stack-git__subtitle">{{ $tc("newCommits", status.newCommits.length, [ status.newCommits.length ]) }}</h3>
                <ul>
                    <li v-for="commit in status.newCommits.slice(0, 5)" :key="commit.oid">
                        <a :href="commitLink(status.url, commit.oid)" target="_blank" rel="noopener" class="stack-git__mono">{{ commit.oid.slice(0, 7) }}</a>
                        <span class="stack-git__message">{{ subject(commit.message) }}</span>
                        <span class="stack-git__muted">{{ commit.author }} · {{ $t("timeAgo", [ ago(commit.date) ]) }}</span>
                    </li>
                </ul>
                <p v-if="status.newCommits.length > 5" class="stack-git__muted">{{ $t("andMoreCommits", [ status.newCommits.length - 5 ]) }}</p>
            </div>

            <div v-if="status.behind || status.changedFiles.length > 0" class="stack-git__actions">
                <DkButton v-if="status.changedFiles.length > 0" size="sm" variant="outline-neutral" icon="code-compare" @click="showDiff = true">{{ $tc("showChanges", status.changedFiles.length, [ status.changedFiles.length ]) }}</DkButton>
                <DkButton size="sm" variant="outline-neutral" icon="file-import" :disabled="ctx.processing" @click="confirm(false)">{{ $t("syncFiles") }}</DkButton>
                <DkButton size="sm" variant="primary" icon="cloud-arrow-down" :disabled="ctx.processing" @click="confirm(true)">{{ $t("syncAndDeploy") }}</DkButton>
            </div>
        </div>

        <GitDiffDialog v-if="showDiff" :endpoint="ctx.endpoint" :stack-name="ctx.stack.name" @close="showDiff = false" />

        <DkModal v-model="showConfirm" :title="confirmDeploy ? $t('syncAndDeploy') : $t('syncFiles')" :ok-title="confirmDeploy ? $t('syncAndDeploy') : $t('syncFiles')" :cancel-title="$t('cancel')" @ok="ctx.syncFromGit(confirmDeploy)">
            <p>{{ confirmDeploy ? $t("syncDeployMsg") : $t("syncFilesMsg") }}</p>
            <p v-if="status.drift" class="stack-git__note stack-git__note--warn mb-0">{{ $t("syncOverwritesLocal") }}</p>
        </DkModal>

        <DkModal v-model="showUnlink" :title="$t('unlinkFromGit')" :ok-title="$t('unlinkFromGit')" ok-variant="danger" :cancel-title="$t('cancel')" @ok="unlink">
            {{ $t("unlinkFromGitMsg") }}
        </DkModal>
    </section>
</template>

<script setup lang="ts">
/**
 * Stack overview: the stack's repository, folder and synced commit, new
 * commits that changed its folder, local changes, and Sync / Sync & deploy.
 * Shown only for stacks loaded from Git.
 */
import { computed, getCurrentInstance, ref } from "vue";
import DkButton from "../ui/DkButton.vue";
import DkMenu from "../ui/DkMenu.vue";
import DkMenuItem from "../ui/DkMenuItem.vue";
import DkModal from "../ui/DkModal.vue";
import GitStatePill from "./GitStatePill.vue";
import GitDiffDialog from "./GitDiffDialog.vue";
import { commitLink, repoName, subject } from "./git";
import { ago } from "../volumes/volumes";
import { useStackContext } from "../stack/context";

const ctx = useStackContext();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

const status = computed(() => ctx.gitStatus);
const refreshing = ref(false);
const showDiff = ref(false);
const showConfirm = ref(false);
const confirmDeploy = ref(false);
const showUnlink = ref(false);

/** Check the repository for new commits now */
function refresh() {
    refreshing.value = true;
    ctx.refreshGit(() => {
        refreshing.value = false;
    });
}

/**
 * Ask before syncing
 * @param deploy Deploy afterwards
 */
function confirm(deploy: boolean) {
    confirmDeploy.value = deploy;
    showConfirm.value = true;
}

/** Stop loading the stack from Git; its files stay */
function unlink() {
    root.emitAgent(ctx.endpoint, "gitUnlinkStack", ctx.stack.name, (res: { ok: boolean }) => {
        root.toastRes(res);
        ctx.loadGitStatus();
    });
}
</script>

<style scoped lang="scss">
.stack-git {
    margin-bottom: var(--dk-space-4);
}

.stack-git__head {
    flex-wrap: wrap;
    gap: var(--dk-space-2);
}

.stack-git__checked {
    margin-left: auto;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.stack-git__facts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: var(--dk-space-3);
    margin: 0;

    dt {
        color: var(--dk-color-text-muted);
        font-size: var(--dk-font-size-xs);
        font-weight: 500;
    }

    dd {
        margin: 0;
        overflow-wrap: anywhere;
    }
}

.stack-git__mono {
    font-family: var(--dk-font-mono);
    font-size: var(--dk-font-size-sm);
}

.stack-git__muted {
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
}

.stack-git__note {
    margin: var(--dk-space-3) 0 0;
    padding: var(--dk-space-2) var(--dk-space-3);
    border-radius: var(--dk-radius-sm);
    font-size: var(--dk-font-size-sm);
}

.stack-git__note--warn {
    background: color-mix(in srgb, var(--dk-color-status-warning) 14%, transparent);
}

.stack-git__note--error {
    background: color-mix(in srgb, var(--dk-color-status-exited) 12%, transparent);
    color: var(--dk-color-status-exited);
}

.stack-git__commits {
    margin-top: var(--dk-space-3);

    ul {
        margin: 0;
        padding: 0;
        list-style: none;
    }

    li {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 0 var(--dk-space-2);
        padding: var(--dk-space-1) 0;
    }
}

.stack-git__subtitle {
    margin: 0 0 var(--dk-space-1);
    font-size: var(--dk-font-size-sm);
    font-weight: 600;
}

.stack-git__message {
    min-width: 0;
    color: var(--dk-color-text-strong);
}

.stack-git__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--dk-space-2);
    margin-top: var(--dk-space-3);
}
</style>
