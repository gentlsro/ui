<script setup lang="ts" vapor>
// Store
import { useListStore } from './stores/list.store'

const { classes } = useListStore()
const element = useTemplateRef<HTMLDivElement>('element')

defineExpose({ element })
</script>

<template>
  <div
    ref="element"
    data-slot="move-handle"
    :class="classes.moveHandle"
    aria-hidden="true"
    @click.stop.prevent
  >
    <slot>
      <div
        data-slot="move-handle-icon"
        :class="classes.moveHandleIcon"
      />
    </slot>
  </div>
</template>
