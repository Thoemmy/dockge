<template>
    <div class="stack-toolbar">
        <!-- Editing -->
        <template v-if="ctx.isEditMode">
            <DkButton v-if="!ctx.isAdd" :size="size" :disabled="ctx.processing" @click="ctx.discardStack">
                {{ $t("discardStack") }}
            </DkButton>
            <DkButton :size="size" icon="save" :disabled="ctx.processing" @click="ctx.saveStack">
                {{ $t("saveStackDraft") }}
            </DkButton>
            <DkButton :size="size" variant="primary" icon="rocket" :disabled="ctx.processing" @click="ctx.deployStack">
                {{ $t("deployStack") }}
            </DkButton>
        </template>

        <!-- Viewing: one primary action, Restart when running, Start otherwise -->
        <template v-else>
            <DkButton :size="size" icon="pen" :disabled="ctx.processing" @click="ctx.enableEditMode">
                {{ $t("editStack") }}
            </DkButton>
            <DkButton :size="size" icon="cloud-arrow-down" :disabled="ctx.processing" @click="ctx.updateStack">
                {{ $t("updateStack") }}
            </DkButton>
            <DkButton v-if="ctx.active" :size="size" icon="stop" :disabled="ctx.processing" @click="ctx.stopStack">
                {{ $t("stopStack") }}
            </DkButton>
            <DkButton v-if="ctx.active" :size="size" variant="primary" icon="rotate" :disabled="ctx.processing" @click="ctx.restartStack">
                {{ $t("restartStack") }}
            </DkButton>
            <DkButton v-else :size="size" variant="primary" icon="play" :disabled="ctx.processing" @click="ctx.startStack">
                {{ $t("startStack") }}
            </DkButton>

            <DkMenu align="end" :size="size" icon="ellipsis" :aria-label="$t('More actions')">
                <DkMenuItem icon="stop" @click="ctx.downStack">
                    {{ $t("downStack") }}
                </DkMenuItem>
                <DkMenuDivider />
                <DkMenuItem icon="trash" danger @click="showDeleteDialog = true">
                    {{ $t("deleteStack") }}
                </DkMenuItem>
            </DkMenu>
        </template>

        <!-- Delete Dialog -->
        <DkModal v-model="showDeleteDialog" :aria-label="$t('deleteStack')" :cancel-title="$t('cancel')" :ok-title="$t('deleteStack')" ok-variant="danger" @ok="ctx.deleteStack">
            {{ $t("deleteStackMsg") }}
        </DkModal>
    </div>
</template>

<script setup lang="ts">
/**
 * Stack actions. Viewing: Edit, Update, Stop, and Restart or Start as the
 * one primary button; Stop & down and Delete are in the "more" menu.
 * Editing: Discard, Save, Deploy.
 */
import { computed, getCurrentInstance, ref } from "vue";
import DkButton from "../ui/DkButton.vue";
import DkMenu from "../ui/DkMenu.vue";
import DkMenuItem from "../ui/DkMenuItem.vue";
import DkMenuDivider from "../ui/DkMenuDivider.vue";
import DkModal from "../ui/DkModal.vue";
import { useStackContext } from "./context";

const ctx = useStackContext();
const showDeleteDialog = ref(false);

// Smaller buttons on phones
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;
const size = computed(() => (root.isMobile ? "sm" : "md"));
</script>

<style scoped lang="scss">
.stack-toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--dk-space-2);

    // The "more" trigger is icon-only: no caret
    :deep(.dropdown-toggle::after) {
        display: none;
    }
}
</style>
