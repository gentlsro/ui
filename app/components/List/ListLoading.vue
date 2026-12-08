<script setup lang="ts" vapor>
// Store
import { useListStore } from './stores/list.store'

const { classes, isFirstFetch, items, isLoading, isTransforming, listItems } = useListStore()
</script>

<template>
  <div
    v-if="(isFirstFetch && !items.length && isLoading) || (isTransforming && !listItems.length)"
    data-slot="loading"
    class="list-loading"
    :class="classes.loading"
  >
    <LoaderBlock size="md" />
  </div>
</template>
