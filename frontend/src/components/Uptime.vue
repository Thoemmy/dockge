<template>
    <DkStatus :status="stack?.status" pill />
</template>

<script setup lang="ts">
/**
 * A stack's status as a tinted pill with its shape and label.
 * See ui/DkStatus.vue for the shapes.
 */
import DkStatus from "./ui/DkStatus.vue";

defineProps<{
    stack?: { status?: number } | null;
}>();
</script>
