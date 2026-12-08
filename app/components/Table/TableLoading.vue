<script setup lang="ts" vapor>
// Store
import { useTableStore } from './stores/table.store'

const { classes } = useTableStore()
</script>

<template>
  <div
    data-slot="loading"
    class="table-loading"
    :class="classes.loading"
  >
    <LoaderBlock size="xl" />
  </div>
</template>
