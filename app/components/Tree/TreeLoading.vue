<script setup lang="ts" vapor>
// Store
import { useTreeStore } from './stores/tree.store'

const { classes } = useTreeStore()
</script>

<template>
  <div
    data-slot="loading"
    class="tree__loading"
    :class="classes.loading"
  >
    <LoaderBlock size="lg" />
  </div>
</template>
