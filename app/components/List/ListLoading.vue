<script setup lang="ts">
// Store
import { useListStore } from './stores/list.store'

const { classes, loaderSlot } = useListStore()
</script>

<template>
  <div
    v-if="loaderSlot === 'body'"
    data-slot="loading"
    class="list-loading"
    :class="classes.loading"
  >
    <LoaderInline size="xs" />
  </div>
</template>
