<script setup lang="ts" vapor>
// Store
import { useQueryBuilderStore } from './query-builder.store'

const { classes } = useQueryBuilderStore()
</script>

<template>
  <div
    data-slot="move-handler"
    class="query-builder-move-handler"
    :class="classes.moveHandler"
  >
    <div :class="classes.moveHandlerIcon" />
  </div>
</template>
