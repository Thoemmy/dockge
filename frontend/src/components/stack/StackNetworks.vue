<template>
    <div>
        <h4 class="mb-3">{{ $tc("network", 2) }}</h4>
        <div class="shadow-box big-padding mb-3">
            <NetworkInput />
        </div>
    </div>
</template>

<script setup lang="ts">
/** The stack's top-level `networks` */
import NetworkInput from "../NetworkInput.vue";
</script>
