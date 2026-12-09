<script setup lang="ts" vapor>
// Types
import type { IFileInputProps } from './types/file-input-props.type'

type IProps = Pick<IFileInputProps, 'multi'>

defineProps<IProps>()
</script>

<template>
  <div class="file-input__empty">
    <div class="i-material-symbols:upload w-16 h-16" />
    <div class="flex flex-col px-3 text-center">
      {{ $t('file.upload', multi ? 2 : 1) }}
    </div>
  </div>
</template>

<style lang="scss" scoped>
.file-input__empty {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  place-items: center;
  color: oklch(55.6% 0 0);
  pointer-events: none;
}

.file-input:hover .file-input__empty {
  color: var(--color-darker);
}

.dark .file-input:hover .file-input__empty {
  color: #dee2e6;
}
</style>
