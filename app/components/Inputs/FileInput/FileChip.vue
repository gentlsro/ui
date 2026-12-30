<script setup lang="ts">
import { FileModel, handleDownloadFile } from '#imports'

// Types
import type { IFileInputProps } from './types/file-input-props.type'

// Functions
import { getFileLabel } from './functions/get-file-label'

type IProps = Pick<IFileInputProps, 'disabled' | 'readonly' | 'downloadUrl' | 'noDownloadButton'>
  & { chip: File | IFile | FileModel }

const props = defineProps<IProps>()

defineEmits<{
  (e: 'remove'): void
}>()

const { formatBytes } = useNumber()
// A picked file that is not uploaded yet has nothing to download
const isDownloadable = computed(() => props.chip instanceof FileModel ? !!props.chip.path : 'path' in props.chip)
const label = computed(() => getFileLabel(props.chip, formatBytes))
</script>

<template>
  <Chip
    :label="label"
    class="min-w-20 h-6.5 !py-0"
    :has-remove="!(readonly || disabled)"
    @click.stop.prevent
    @remove="$emit('remove')"
  >
    <!-- Download btn -->
    <Btn
      v-if="!noDownloadButton && isDownloadable"
      size="auto"
      class="w-5 h-5 bg-primary text-on-primary self-center"
      icon="i-material-symbols:download"
      :aria-label="$t('file.download')"
      @click.stop.prevent="handleDownloadFile(chip as IFile, { url: downloadUrl })"
      @mousedown.stop.prevent
    />

    <span class="truncate">
      {{ label }}
    </span>
  </Chip>
</template>
