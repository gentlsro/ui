<script setup lang="ts" vapor>
// Types
import type { IFileInputProps } from './types/file-input-props.type'

const props = defineProps<IFileInputProps & {
  fileRemoveFnc: (idx: number | string) => void
  openFileDialog: () => void
}>()

// Layout
const model = toRef(props, 'modelValue')

const isEditable = computed(() => {
  return !props.readonly && !props.disabled
})

function handleClick() {
  if (!isEditable.value) {
    return
  }

  if (!props.multi) {
    props.openFileDialog()
  }
}
</script>

<template>
  <div
    class="file-input__inner"
    :class="[ui?.innerClass, { 'is-editable': isEditable, 'is-multi': multi }]"
    :style="ui?.innerStyle"
    @click="handleClick"
  >
    <FilePreview
      v-for="(file, idx) in model"
      :key="idx"
      :file
      :editable="isEditable"
      :no-download-button
      :download-url
      :no-preview
      @remove="fileRemoveFnc(idx)"
      @click.stop.prevent
    />

    <slot name="add">
      <FileInputAdd
        v-if="multi && isEditable"
        :multi
        @click="openFileDialog"
      />
    </slot>
  </div>
</template>

<style lang="scss" scoped>
.file-input__inner {
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 0.5rem;
  min-height: 12.5rem;
  padding: 0.5rem;
  border-color: rgb(212 212 212 / 0.8);
  border-radius: 0.75rem;
  background-color: white;
  overflow: auto;
  cursor: default;

  &.is-dragger-over,
  &:hover {
    border-color: #d4d4d4;

    .file-input-wrapper-hint {
      color: var(--color-darker);
    }
  }

  &.is-editable:not(.is-multi) {
    cursor: pointer;
  }
}

.dark .file-input__inner {
  border-color: rgb(82 82 82 / 0.5);
  background-color: #080808;

  &.is-dragger-over,
  &:hover {
    border-color: #525252;

    .file-input-wrapper-hint {
      color: #dee2e6;
    }
  }
}
</style>
