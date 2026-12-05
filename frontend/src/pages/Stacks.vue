<template>
    <div>
        <div class="stacks-head">
            <h1 class="stacks-head__title">{{ $t("stacks") }}</h1>
            <DkButton to="/git" variant="outline-neutral" icon="code-branch" class="stacks-head__git" :aria-label="$t('gitRepositories')" :title="$t('gitRepositories')" />
            <DkButton to="/compose" variant="primary" icon="plus" class="stacks-head__new" :aria-label="$t('newStack')" :title="$t('newStack')" />
        </div>
        <StackList filters />
    </div>
</template>

<script setup lang="ts">
/**
 * The stack list as a page, for mobile. On wider screens the list is the
 * sidebar of every page, so this redirects home.
 */
import { getCurrentInstance, watch } from "vue";
import { useRouter } from "vue-router";
import DkButton from "../components/ui/DkButton.vue";
import StackList from "../components/StackList.vue";

const router = useRouter();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const root = getCurrentInstance()?.proxy?.$root as any;

watch(() => root.isMobile, (isMobile) => {
    if (!isMobile) {
        router.replace("/");
    }
}, { immediate: true });
</script>

<style scoped lang="scss">
.stacks-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--dk-space-3);
}

.stacks-head__title {
    margin: 0;
    color: var(--dk-color-text-strong);
    font-size: 28px;
    font-weight: 700;
    letter-spacing: -0.02em;
}

.stacks-head__git {
    margin-right: var(--dk-space-2);
    margin-left: auto;
}

.stacks-head__new,
.stacks-head__git {
    display: inline-flex;
    align-items: center;
    width: 44px;
    height: 44px;
    justify-content: center;
    padding: 0;
    border-radius: var(--dk-radius-md);
}
</style>
