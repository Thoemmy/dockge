<template>
    <div class="mb-3">
        <DkButtonGroup class="me-2">
            <DkButton v-if="ctx.isEditMode" :size="size" variant="primary" icon="rocket" :disabled="ctx.processing" @click="ctx.deployStack">
                {{ $t("deployStack") }}
            </DkButton>

            <DkButton v-if="ctx.isEditMode" :size="size" icon="save" :disabled="ctx.processing" @click="ctx.saveStack">
                {{ $t("saveStackDraft") }}
            </DkButton>

            <DkButton v-if="!ctx.isEditMode" :size="size" variant="secondary" icon="pen" :disabled="ctx.processing" @click="ctx.enableEditMode">
                {{ $t("editStack") }}
            </DkButton>

            <DkButton v-if="!ctx.isEditMode && !ctx.active" :size="size" variant="primary" icon="play" :disabled="ctx.processing" @click="ctx.startStack">
                {{ $t("startStack") }}
            </DkButton>

            <DkButton v-if="!ctx.isEditMode && ctx.active" :size="size" icon="rotate" :disabled="ctx.processing" @click="ctx.restartStack">
                {{ $t("restartStack") }}
            </DkButton>

            <DkButton v-if="!ctx.isEditMode" :size="size" icon="cloud-arrow-down" :disabled="ctx.processing" @click="ctx.updateStack">
                {{ $t("updateStack") }}
            </DkButton>

            <DkButton v-if="!ctx.isEditMode && ctx.active" :size="size" icon="stop" :disabled="ctx.processing" @click="ctx.stopStack">
                {{ $t("stopStack") }}
            </DkButton>

            <DkMenu class="btn-group" :size="size" :aria-label="$t('More actions')">
                <DkMenuItem icon="stop" @click="ctx.downStack">
                    {{ $t("downStack") }}
                </DkMenuItem>
            </DkMenu>
        </DkButtonGroup>

        <DkButton v-if="ctx.isEditMode && !ctx.isAdd" :size="size" :disabled="ctx.processing" @click="ctx.discardStack">{{ $t("discardStack") }}</DkButton>
        <DkButton v-if="!ctx.isEditMode" :size="size" variant="danger" icon="trash" :disabled="ctx.processing" @click="showDeleteDialog = !showDeleteDialog">
            {{ $t("deleteStack") }}
        </DkButton>

        <!-- Delete Dialog -->
        <DkModal v-model="showDeleteDialog" :aria-label="$t('deleteStack')" :cancel-title="$t('cancel')" :ok-title="$t('deleteStack')" ok-variant="danger" @ok="ctx.deleteStack">
            {{ $t("deleteStackMsg") }}
        </DkModal>
    </div>
</template>

<script setup lang="ts">
/** Stack actions: deploy, save, edit, start, stop, ..., and the delete confirmation */
import { computed, getCurrentInstance, ref } from "vue";
import DkButton from "../ui/DkButton.vue";
import DkButtonGroup from "../ui/DkButtonGroup.vue";
import DkMenu from "../ui/DkMenu.vue";
import DkMenuItem from "../ui/DkMenuItem.vue";
import DkModal from "../ui/DkModal.vue";
import { useStackContext } from "./context";

const ctx = useStackContext();
const showDeleteDialog = ref(false);

// Smaller buttons on phones, so the toolbar fits the width
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;
const size = computed(() => (root.isMobile ? "sm" : "md"));
</script>
