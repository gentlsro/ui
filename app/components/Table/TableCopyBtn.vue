<script setup lang="ts">
// NOTE: The table has a single copy button that moves to the hovered cell (see `TableRow`), as one button per cell
// would add up across rows

// Store
import { useTableStore } from './stores/table.store'

const { copyCell, classes } = useTableStore()

const copyValue = computed(() => copyCell.value?.getCopyValue())

// The "copied" state belongs to the cell it was copied from, so the next cell gets a fresh button
const btnKey = ref(0)
let isCopied = false

watch(() => copyCell.value?.el, () => {
  if (isCopied) {
    isCopied = false
    btnKey.value++
  }
})

function handleClick() {
  isCopied = true
}

function handleFormat(value: any) {
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value, null, 2)
    } catch {
      return value
    }
  }

  return value
}
</script>

<template>
  <Teleport
    v-if="copyCell && copyValue"
    :to="copyCell.el"
  >
    <CopyBtn
      :key="btnKey"
      size="sm"
      class="copy-btn"
      :ui="{ base: classes.copyBtn }"
      :model-value="copyValue.value"
      no-text
      :transform="handleFormat"
      @click.stop.prevent="handleClick"
    />
  </Teleport>
</template>
