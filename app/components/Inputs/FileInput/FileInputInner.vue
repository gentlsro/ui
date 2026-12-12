<script setup lang="ts">
// Types
import type { IFileInputProps } from './types/file-input-props.type'

const props = defineProps<IFileInputProps & {
  fileRemoveFnc: (idx: number | string) => void
  openFileDialog: () => void
  isOverDropZone?: boolean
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
    :class="[
      ui?.innerClass,
      {
        'is-editable': isEditable,
        'is-multi': multi,
        'is-dragged-over': isOverDropZone,
        'is-disabled': disabled,
      },
    ]"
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
  // (min(): a field narrower than one card shrinks the card instead of scrolling it)
  grid-template-columns: repeat(auto-fill, minmax(min(216px, 100%), 1fr));
  align-content: start;
  gap: 0.625rem;
  min-height: 11.5rem;
  padding: 0.625rem;
  border: 1px solid var(--color-field-border);
  border-radius: var(--radius-custom);
  background-color: var(--color-surface-alt);
  overflow: auto;
  cursor: default;
  transition:
    border-color 150ms ease,
    background-color 150ms ease,
    box-shadow 150ms ease;

  &.is-editable:hover {
    border-color: var(--color-field-border-hover);
  }

  [data-slot='control'][aria-invalid='true'] > & {
    border-color: var(--color-danger);
  }

  &.is-dragged-over {
    border-style: dashed;
    border-color: var(--color-primary-ink);
    background-color: color-mix(in srgb, var(--color-selected) 70%, var(--color-surface-alt));
    box-shadow: 0 0 0 3px var(--color-focus-halo);
  }

  &.is-editable:not(.is-multi) {
    cursor: pointer;
  }

  &.is-disabled {
    opacity: 0.6;
  }
}
</style>
