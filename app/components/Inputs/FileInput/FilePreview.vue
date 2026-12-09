<script setup lang="ts" vapor>
import { FileModel, handleDownloadFile } from '#imports'

// Constants
import { IMAGE_TYPES } from './constants/image-types'
import { ICON_BY_FILE_TYPE } from './constants/icon-by-file-type'

type IProps = {
  downloadUrl?: string | ((file: IFile) => string)
  editable?: boolean
  file: FileModel | IFile
  noDownloadButton?: boolean
  fileDownloadTitle?: string

  /**
   * When true, the preview will not be shown, just an icon
   */
  noPreview?: boolean
}

const props = defineProps<IProps>()
defineEmits<{
  (e: 'remove'): void
}>()

// Utils
const { formatNumber, formatBytes } = useNumber()

const icon = computed(() => {
  const icon = ICON_BY_FILE_TYPE[props.file.type as keyof typeof ICON_BY_FILE_TYPE]
    || 'i-solar:file-linear'

  return icon
})

const isMounted = ref(false)
onMounted(() => isMounted.value = true)

const localImageUrl = useObjectUrl(() => {
  if (
    isMounted.value
    && !props.noPreview
    && props.file instanceof FileModel
    && IMAGE_TYPES.includes(props.file.type ?? '')
  ) {
    return props.file.file
  }
})

const imageUrl = computed(() => {
  if (props.noPreview || !IMAGE_TYPES.includes(props.file.type ?? '')) {
    return
  }

  return props.file instanceof FileModel
    ? localImageUrl.value
    : getLocalImageUrl(props.file.path)
})
</script>

<template>
  <div class="file-preview">
    <div class="file-preview__header">
      <span class="file-preview__filename">
        {{ file.name }}
      </span>

      <Btn
        v-if="editable"
        size="xs"
        preset="CLOSE"
        :aria-label="$t('file.remove')"
        class="self-start"
        @click.stop.prevent="$emit('remove')"
      />
    </div>

    <div class="file-preview__image">
      <img
        v-if="imageUrl"
        :src="imageUrl"
        :alt="file.name"
        height="100"
      >

      <div
        v-else
        class="h-10 w-10"
        :class="icon"
      />
    </div>

    <div
      v-if="file instanceof FileModel || !noDownloadButton"
      class="file-preview__download rounded-b-lg overflow-hidden"
    >
      <!-- Download button - simple File instance -->
      <Btn
        v-if="!(file instanceof FileModel)"
        size="sm"
        class="!rounded-t-none w-full"
        :label="fileDownloadTitle ?? $t('file.download')"
        @click.stop.prevent="handleDownloadFile(file, { url: downloadUrl })"
      />

      <!-- Download file -->
      <Btn
        v-else-if="!noDownloadButton && file.isUploaded"
        size="sm"
        class="!rounded-t-none w-full"
        :label="fileDownloadTitle ?? $t('file.download')"
        @click.stop.prevent="handleDownloadFile(file, { url: downloadUrl })"
      />

      <!-- Upload failed -->
      <Btn
        v-else-if="file.hasError"
        :label="$t('file.uploadFailed')"
        size="sm"
        class="!rounded-t-none w-full text-danger bg-danger/15"
      />

      <!-- To be uploaded -->
      <div
        v-else-if="!file.isUploading && !file.isUploaded"
        :label="$t('file.added')"
        class="flex items-center justify-center rounded-custom rounded-t-none w-full h-8 bg-blue-50 dark:bg-[#222222] tracking-wide text-ca text-xs"
      >
        {{ formatBytes(file.file.size) }}
      </div>

      <!-- Uploaded successfully -->
      <Btn
        v-else-if="!file.isUploading"
        :label="$t('file.uploaded')"
        size="sm"
        class="!rounded-t-none w-full text-positive"
      />

      <!-- Uploading - Progress bar -->
      <ProgressBar
        v-else
        :label="progress => `${$t('file.uploading')}... (${formatNumber(progress)}%)`"
        :progress="file.uploadProgress"
        class="rounded-b-lg"
      />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.file-preview {
  display: grid;
  grid-template-rows: auto 1fr auto;
  gap: 0.5rem;
  align-items: center;
  width: 100%;
  height: auto;
  border-radius: 0.75rem;
  color: light-dark(rgb(var(--color-text-muted-rgb, 82 82 82)), rgb(var(--color-text-muted-rgb, 163 163 163)));
  background-color: white;

  &__filename {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    align-self: center;
    margin-block: 0.25rem;
    font-size: 0.875rem;
    line-height: 1.25rem;
    letter-spacing: 0.025em;
    color: light-dark(rgb(var(--color-text-muted-rgb, 82 82 82)), rgb(var(--color-text-muted-rgb, 163 163 163)));
    overflow-wrap: break-word;
  }

  &__header {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    column-gap: 0.5rem;
    width: 100%;
    padding: 0.25rem 0.5rem 0.5rem;
    overflow: auto;
  }

  &__image {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 0.75rem 1rem;

    img {
      height: 5rem;
      border-radius: 0.75rem;
      object-fit: contain;
      object-position: center;
    }
  }

  &:hover {
    box-shadow: 0 0 4px 2px light-dark(rgb(212 212 212 / 0.5), rgb(64 64 64 / 0.3));
    color: #222222;
  }
}

.light .file-preview {
  border: 1px solid #e5e5e5;
}

.dark .file-preview {
  background-color: black;

  &:hover {
    color: #f6f6f6;
  }
}
</style>
