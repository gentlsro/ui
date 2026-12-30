<script setup lang="ts">
// Types
import type { IFileInputProps } from './types/file-input-props.type'

const props = defineProps<IFileInputProps & {
  fileRemoveFnc: (idx: number | string) => void
  openFileDialog: () => void
}>()

// Layout
const model = toRef(props, 'modelValue')

const CHIP_ROW_HEIGHT_PX = 26
const CHIP_ROW_GAP_PX = 4

const maxHeight = computed(() => {
  const rows = props.maxChipsRows

  if (!rows || rows <= 0) {
    return undefined
  }

  return `${rows * CHIP_ROW_HEIGHT_PX + (rows - 1) * CHIP_ROW_GAP_PX}px`
})

const isEditable = computed(() => {
  return !props.readonly && !props.disabled
})

function handleClick() {
  if (isEditable.value) {
    props.openFileDialog()
  }
}
</script>

<template>
  <HorizontalScroller
    v-if="useScroller"
    :arrow-tabindex="-1"
    :class="ui?.innerClass"
    :style="ui?.innerStyle"
    :ui="{ contentClass: ({ defaults }) => [defaults.all, 'items-center gap-1'] }"
    @click.stop="handleClick"
  >
    <FileChip
      v-for="(file, idx) in model"
      :key="idx"
      :chip="file"
      :readonly
      :disabled
      :class="ui?.chipClass"
      :style="ui?.chipStyle"
      :no-download-button
      :download-url
      @remove="fileRemoveFnc(idx)"
    />
  </HorizontalScroller>

  <ScrollArea
    v-else
    class="file-input-simple__inner"
    :class="[ui?.innerClass, { 'is-editable': isEditable, 'is-multi': multi }]"
    :style="{ ...ui?.innerStyle, maxHeight }"
    :ui="{ content: 'flex flex-wrap items-center gap-1' }"
    @click.stop="handleClick"
  >
    <FileChip
      v-for="(file, idx) in model"
      :key="idx"
      :chip="file"
      :readonly
      :disabled
      :class="ui?.chipClass"
      :style="ui?.chipStyle"
      :no-download-button
      :download-url
      @remove="fileRemoveFnc(idx)"
    />
  </ScrollArea>
</template>
