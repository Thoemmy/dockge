<template>
    <div :class="{ 'stacks-page': !$root.isMobile }">
        <div class="stacks-head">
            <h1 class="stacks-head__title">{{ $t("stacks") }}</h1>
            <template v-if="$root.isMobile">
                <DkButton to="/git" variant="outline-neutral" icon="code-branch" class="stacks-head__git" :aria-label="$t('gitRepositories')" :title="$t('gitRepositories')" />
                <DkButton to="/templates" variant="outline-neutral" icon="shapes" class="stacks-head__git stacks-head__templates" :aria-label="$t('appTemplates')" :title="$t('appTemplates')" />
                <DkButton to="/compose" variant="primary" icon="plus" class="stacks-head__new" :aria-label="$t('newStack')" :title="$t('newStack')" />
            </template>
            <div v-else class="stacks-head__actions">
                <DkButton to="/git" size="sm" variant="outline-neutral" icon="code-branch">{{ $t("gitRepositories") }}</DkButton>
                <DkButton to="/templates" size="sm" variant="outline-neutral" icon="shapes">{{ $t("fromTemplate") }}</DkButton>
                <DkButton to="/compose" size="sm" variant="primary" icon="plus">{{ $t("newStack") }}</DkButton>
            </div>
        </div>
        <StackList v-if="$root.isMobile" filters />
        <StacksTable v-else />
    </div>
</template>

<script setup lang="ts">
/**
 * All stacks: a table with status, resources, Git and updates on wider
 * screens, the stack list on phones.
 */
import DkButton from "../components/ui/DkButton.vue";
import StackList from "../components/StackList.vue";
import StacksTable from "../components/StacksTable.vue";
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

.stacks-page .stacks-head {
    margin: var(--dk-space-4) 0;
}

.stacks-head__actions {
    display: flex;
    gap: var(--dk-space-2);
    margin-left: auto;
}

.stacks-page .stacks-head__title {
    font-size: var(--dk-font-size-xl);
}

.stacks-head__git {
    margin-right: var(--dk-space-2);
    margin-left: auto;
}

.stacks-head__templates {
    margin-left: 0;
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
