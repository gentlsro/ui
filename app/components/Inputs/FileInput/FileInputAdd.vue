<script setup lang="ts" vapor>
import type { IFileInputProps } from './types/file-input-props.type'

type IProps = Pick<IFileInputProps, 'multi'>

defineOptions({ inheritAttrs: false })

defineProps<IProps>()
</script>

<template>
  <button
    type="button"
    v-bind="$attrs"
    class="file-add"
    :aria-label="$t('file.add', multi ? 2 : 1)"
    :title="$t('file.add', multi ? 2 : 1)"
  >
    <div
      class="file-add__icon i-lucide:plus size-8 shrink-0"
      aria-hidden="true"
    />
  </button>
</template>

<style lang="scss" scoped>
.file-add {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  min-height: 10.5rem;
  padding: 1rem;
  border: 1.5px dashed var(--color-line);
  border-radius: var(--radius-custom);
  background-color: transparent;
  color: var(--color-subtle);
  cursor: pointer;
  transition:
    border-color 150ms ease,
    background-color 150ms ease,
    color 150ms ease;

  &:hover {
    border-color: var(--color-primary-line);
    background-color: color-mix(in srgb, var(--color-selected) 50%, transparent);
    color: var(--color-primary-ink);
  }

  &:focus-visible {
    outline: 2px solid var(--color-focus);
    outline-offset: -2px;
  }
}

.file-add__icon {
  transition: transform 150ms ease;

  .file-add:hover & {
    transform: scale(1.08);
  }
}
</style>
