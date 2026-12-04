<template>
    <div class="mb-3">
        <DkButtonGroup class="me-2">
            <DkButton v-if="ctx.isEditMode" variant="primary" icon="rocket" :disabled="ctx.processing" @click="ctx.deployStack">
                {{ $t("deployStack") }}
            </DkButton>

            <DkButton v-if="ctx.isEditMode" icon="save" :disabled="ctx.processing" @click="ctx.saveStack">
                {{ $t("saveStackDraft") }}
            </DkButton>

            <DkButton v-if="!ctx.isEditMode" variant="secondary" icon="pen" :disabled="ctx.processing" @click="ctx.enableEditMode">
                {{ $t("editStack") }}
            </DkButton>

            <DkButton v-if="!ctx.isEditMode && !ctx.active" variant="primary" icon="play" :disabled="ctx.processing" @click="ctx.startStack">
                {{ $t("startStack") }}
            </DkButton>

            <DkButton v-if="!ctx.isEditMode && ctx.active" icon="rotate" :disabled="ctx.processing" @click="ctx.restartStack">
                {{ $t("restartStack") }}
            </DkButton>

            <DkButton v-if="!ctx.isEditMode" icon="cloud-arrow-down" :disabled="ctx.processing" @click="ctx.updateStack">
                {{ $t("updateStack") }}
            </DkButton>

            <DkButton v-if="!ctx.isEditMode && ctx.active" icon="stop" :disabled="ctx.processing" @click="ctx.stopStack">
                {{ $t("stopStack") }}
            </DkButton>

            <DkMenu class="btn-group" :aria-label="$t('More actions')">
                <DkMenuItem icon="stop" @click="ctx.downStack">
                    {{ $t("downStack") }}
                </DkMenuItem>
            </DkMenu>
        </DkButtonGroup>

        <DkButton v-if="ctx.isEditMode && !ctx.isAdd" :disabled="ctx.processing" @click="ctx.discardStack">{{ $t("discardStack") }}</DkButton>
        <DkButton v-if="!ctx.isEditMode" variant="danger" icon="trash" :disabled="ctx.processing" @click="showDeleteDialog = !showDeleteDialog">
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
import { ref } from "vue";
import DkButton from "../ui/DkButton.vue";
import DkButtonGroup from "../ui/DkButtonGroup.vue";
import DkMenu from "../ui/DkMenu.vue";
import DkMenuItem from "../ui/DkMenuItem.vue";
import DkModal from "../ui/DkModal.vue";
import { useStackContext } from "./context";

const ctx = useStackContext();
const showDeleteDialog = ref(false);
</script>
