<script setup lang="ts" vapor>
import type { IFileInputProps } from './types/file-input-props.type'

type IProps = Pick<IFileInputProps, 'multi'>

defineOptions({ inheritAttrs: false })

defineProps<IProps>()
</script>

<template>
  <Btn
    v-bind="$attrs"
    class="file-add text-primary"
    icon="i-eva:plus-fill h-8 w-8"
    size="auto"
    stacked
    :label="$t('file.add', multi ? 2 : 1)"
  />
</template>

<style lang="scss" scoped>
.file-add {
  width: 100%;
  height: 100%;
  min-height: 146px; // This is the height of the file preview
  gap: 1rem;
  border: 2px dotted var(--color-primary);
  background-color: white;
}

.dark .file-add {
  background-color: black;
}
</style>
