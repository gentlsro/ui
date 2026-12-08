<script setup lang="ts" vapor>
// Store
import { useTreeStore } from './stores/tree.store'

const { classes } = useTreeStore()
</script>

<template>
  <div
    data-slot="no-data"
    class="tree-no-data"
    :class="classes.noData"
  >
    {{ $t('general.noData') }}
  </div>
</template>
