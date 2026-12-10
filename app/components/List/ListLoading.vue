<script setup lang="ts" vapor>
// Store
import { useListStore } from './stores/list.store'

const { classes, isLoading, isTransforming, listItems, searchConfig } = useListStore()

const isSearchVisible = computed(() => {
  return !!searchConfig.value?.enabled && !searchConfig.value?.hidden
})
</script>

<template>
  <div
    v-if="(isLoading && (!listItems.length || !isSearchVisible)) || (isTransforming && !listItems.length)"
    data-slot="loading"
    class="list-loading"
    :class="classes.loading"
  >
    <LoaderBlock size="md" />
  </div>
</template>
