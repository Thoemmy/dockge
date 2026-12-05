<template>
    <li class="file-row" :class="{ 'file-row--leftover': entry.leftover }" :style="{ '--depth': row.depth }">
        <button
            v-if="entry.type === 'dir'"
            type="button"
            class="file-row__toggle"
            :aria-expanded="row.expanded ? 'true' : 'false'"
            :aria-label="$t(row.expanded ? 'collapseFolder' : 'expandFolder', [ entry.name ])"
            @click="emit('toggle')"
        >
            <font-awesome-icon :icon="folder?.loading && row.expanded ? 'spinner' : row.expanded ? 'chevron-down' : 'chevron-right'" :spin="folder?.loading && row.expanded" aria-hidden="true" />
        </button>
        <span v-else class="file-row__toggle file-row__toggle--none" />
        <font-awesome-icon :icon="icon" class="file-row__icon" aria-hidden="true" />
        <span class="file-row__name">{{ entry.name }}</span>

        <span v-for="mount in entry.mounts" :key="mount.service + mount.target" class="file-badge file-badge--mount">
            {{ $t("mountedAt", [ mount.service, mount.target ]) }}<template v-if="mount.readOnly"> · ro</template>
        </span>
        <span v-if="entry.containsMounts" class="file-badge">{{ $t("containsMounts") }}</span>
        <span v-if="entry.used" class="file-badge">{{ $t(`usedBy_${entry.used}`) }}</span>
        <span v-if="entry.leftover" class="file-badge file-badge--leftover">{{ $t("notInCompose") }}</span>
        <span v-if="stillMounted" class="file-badge file-badge--leftover" :title="$t('stillMountedHint')">
            {{ $t("stillMountedBy", [ stillMounted ]) }}
        </span>

        <span class="file-row__meta">
            <span v-if="entry.sizeBytes >= 0">{{ formatBytes(entry.sizeBytes) }}</span>
            <span class="file-row__age" :title="localDateTime(entry.modifiedAt)">{{ $t("timeAgo", [ ago(entry.modifiedAt) ]) }}</span>
            <DkButton
                v-if="entry.deletable"
                size="sm"
                variant="outline-neutral"
                icon="trash"
                :title="$t('delete')"
                :aria-label="`${$t('delete')}: ${entry.path}`"
                @click="emit('delete')"
            />
            <span v-else class="file-row__spacer" />
        </span>
    </li>
</template>

<script setup lang="ts">
/** One file or folder of the Files tab, with what uses it */
import { computed } from "vue";
import DkButton from "../ui/DkButton.vue";
import { ago } from "../volumes/volumes";
import { formatBytes, localDateTime } from "./stackDetails";
import type { FolderState, TreeRow } from "./files";

const props = defineProps<{
    row: TreeRow;
    /** The folder's loaded content, when it is one */
    folder?: FolderState;
}>();

const emit = defineEmits<{
    (e: "toggle"): void;
    (e: "delete"): void;
}>();

const entry = computed(() => props.row.entry);
const icon = computed(() => entry.value.type === "dir" ? (props.row.expanded ? "folder-open" : "folder") : entry.value.type === "link" ? "link" : "file");

/** Containers that mount it although the compose file no longer does */
const stillMounted = computed(() => {
    if (entry.value.mounts.length > 0 || entry.value.containsMounts || entry.value.mountedBy.length === 0) {
        return "";
    }
    return [ ...new Set(entry.value.mountedBy.map(user => user.container)) ].join(", ");
});
</script>

<style scoped lang="scss">
.file-row__meta {
    display: flex;
    align-items: center;
    gap: var(--dk-space-3);
    margin-left: auto;
    color: var(--dk-color-text-muted);
    font-size: var(--dk-font-size-xs);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}

.file-row__age {
    min-width: 72px;
    text-align: right;

    @media (max-width: 575.98px) {
        display: none;
    }
}

.file-row__spacer {
    width: 31px;
}
</style>
