<script setup lang="ts" vapor>
// Types
import type { IFileInputProps } from './types/file-input-props.type'

type IProps = Pick<IFileInputProps, 'multi'>

defineProps<IProps>()
</script>

<template>
  <div class="file-input__empty">
    <div
      class="file-input__empty-icon i-lucide:upload-cloud size-7"
      aria-hidden="true"
    />

    <div class="file-input__empty-label">
      {{ $t('file.upload', multi ? 2 : 1) }}
    </div>
  </div>
</template>

<style lang="scss" scoped>
.file-input__empty {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 1rem;
  text-align: center;
  color: var(--color-muted);
  pointer-events: none;
  transition: color 150ms ease;
}

.file-input__empty-icon {
  color: var(--color-subtle);
  transition:
    color 150ms ease,
    transform 150ms ease;
}

.file-input__empty-label {
  max-width: 22rem;
  font-size: 0.8125rem;
  line-height: 1.35;
  font-weight: 500;
  color: var(--color-muted);
  transition: color 150ms ease;
}

.file-input:hover .file-input__empty-icon,
.file-input.dragged-over .file-input__empty-icon {
  color: var(--color-primary-ink);
  transform: translateY(-1px);
}

.file-input:hover .file-input__empty-label,
.file-input.dragged-over .file-input__empty-label {
  color: var(--color-ink);
}
</style>
