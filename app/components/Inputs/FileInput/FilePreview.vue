<script setup lang="ts" vapor>
import { FileModel, handleDownloadFile } from '#imports'

// Constants
import { IMAGE_TYPES } from './constants/image-types'
import { VIDEO_TYPES } from './constants/video-types'
import { ICON_BY_FILE_TYPE } from './constants/icon-by-file-type'

type IProps = {
  downloadUrl?: string | ((file: IFile) => string)
  editable?: boolean
  file: File | FileModel | IFile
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

const isFileModel = computed(() => props.file instanceof FileModel)
const isImage = computed(() => IMAGE_TYPES.includes(props.file.type ?? ''))
const isVideo = computed(() => VIDEO_TYPES.includes(props.file.type ?? ''))

const icon = computed(() => {
  const mapped = ICON_BY_FILE_TYPE[props.file.type as keyof typeof ICON_BY_FILE_TYPE]

  if (mapped) {
    return mapped
  }

  if (isImage.value) {
    return 'i-lucide:image'
  }

  if (isVideo.value) {
    return 'i-lucide:film'
  }

  if ((props.file.type ?? '').startsWith('audio/')) {
    return 'i-lucide:music'
  }

  return 'i-lucide:file-text'
})

const isMappedFileTypeIcon = computed(() => {
  return Boolean(ICON_BY_FILE_TYPE[props.file.type as keyof typeof ICON_BY_FILE_TYPE])
})

const fileExtension = computed(() => {
  const name = props.file.name ?? ''
  const dotIndex = name.lastIndexOf('.')

  if (dotIndex > 0 && dotIndex < name.length - 1) {
    return name.slice(dotIndex + 1).toUpperCase().slice(0, 6)
  }

  const subtype = (props.file.type ?? '').split('/')[1]

  return subtype ? subtype.split('+')[0]!.toUpperCase().slice(0, 6) : ''
})

const fileSize = computed(() => {
  if (props.file instanceof FileModel) {
    return props.file.file.size
  }

  return props.file.size ?? 0
})

const hasError = computed(() => {
  return props.file instanceof FileModel && props.file.hasError
})

const isUploading = computed(() => {
  return props.file instanceof FileModel && props.file.isUploading
})

const isUploaded = computed(() => {
  return props.file instanceof FileModel && props.file.isUploaded
})

const uploadProgress = computed(() => {
  return props.file instanceof FileModel ? props.file.uploadProgress : 0
})

function handleDownload() {
  if (props.file instanceof FileModel) {
    handleDownloadFile(props.file, { url: props.downloadUrl })
  } else if ('path' in props.file) {
    handleDownloadFile(props.file, { url: props.downloadUrl })
  }
}

const hasFooter = computed(() => {
  if (props.file instanceof FileModel) {
    return true
  }

  return !props.noDownloadButton && 'path' in props.file
})

const isMounted = ref(false)
const isLightboxOpen = ref(false)
onMounted(() => isMounted.value = true)

watch(() => props.file, () => {
  isLightboxOpen.value = false
})

const localImageUrl = useObjectUrl(() => {
  if (!isMounted.value || props.noPreview || !isImage.value) {
    return
  }

  if (props.file instanceof FileModel) {
    return props.file.file
  }

  if (props.file instanceof File) {
    return props.file
  }
})

const imageUrl = computed(() => {
  if (props.noPreview || !isImage.value) {
    return
  }

  if (props.file instanceof FileModel || props.file instanceof File) {
    return localImageUrl.value
  }

  return props.file.path ? getLocalImageUrl(props.file.path) : undefined
})

function handleOpenLightbox() {
  if (imageUrl.value) {
    isLightboxOpen.value = true
  }
}
</script>

<template>
  <div
    class="file-preview"
    :class="{ 'is-error': hasError }"
  >
    <div class="file-preview__header">
      <div class="file-preview__heading">
        <span
          class="file-preview__filename"
          :title="file.name"
        >
          {{ file.name }}
        </span>

        <div
          v-if="fileExtension || fileSize > 0"
          class="file-preview__meta"
        >
          <span
            v-if="fileExtension"
            class="file-preview__ext"
          >
            {{ fileExtension }}
          </span>
          <span
            v-if="fileExtension && fileSize > 0"
            aria-hidden="true"
          >
            ·
          </span>
          <span
            v-if="fileSize > 0"
            class="tabular-nums"
          >
            {{ formatBytes(fileSize) }}
          </span>
        </div>
      </div>

      <Btn
        v-if="editable"
        size="xs"
        icon="i-lucide:x size-3.5!"
        :aria-label="$t('file.remove')"
        class="file-preview__remove shrink-0 self-start text-subtle hover:bg-hover hover:text-ink"
        @click.stop.prevent="$emit('remove')"
      />
    </div>

    <div
      class="file-preview__image"
      :class="{ 'is-zoomable': !!imageUrl }"
      @click.stop.prevent="handleOpenLightbox"
    >
      <template v-if="imageUrl">
        <img
          :src="imageUrl"
          :alt="file.name"
          height="100"
        >

        <span
          class="file-preview__zoom-badge"
          aria-hidden="true"
        >
          <span class="i-lucide:maximize-2 size-3.5" />
        </span>
      </template>

      <div
        v-else
        class="file-preview__icon-well"
        :class="{ 'is-image': isImage }"
      >
        <div
          :class="[icon, isMappedFileTypeIcon ? 'size-8' : 'size-5.5']"
          aria-hidden="true"
        />
      </div>
    </div>

    <div
      v-if="hasFooter"
      class="file-preview__download"
      :class="{ 'is-error': hasError }"
    >
      <!-- Download button - simple IFile instance -->
      <Btn
        v-if="!isFileModel"
        size="xs"
        icon="i-lucide:download size-3.5!"
        no-uppercase
        class="w-full justify-center text-muted hover:text-ink"
        :label="fileDownloadTitle ?? $t('file.download')"
        @click.stop.prevent="handleDownload"
      />

      <!-- Upload failed -->
      <div
        v-else-if="hasError"
        class="file-preview__status text-danger-ink"
      >
        <span
          class="i-lucide:alert-circle size-3.5 shrink-0"
          aria-hidden="true"
        />
        <span class="truncate">{{ $t('file.uploadFailed') }}</span>
      </div>

      <!-- Uploading - Progress bar -->
      <ProgressBar
        v-else-if="isUploading"
        :label="progress => `${$t('file.uploading')} · ${formatNumber(progress)}%`"
        :progress="uploadProgress"
        class="h-6! w-full"
      />

      <!-- Uploaded - Download button -->
      <div
        v-else-if="!noDownloadButton && isUploaded"
        class="flex w-full items-center justify-between gap-1.5"
      >
        <span class="file-preview__status text-positive-ink">
          <span
            class="i-lucide:check-circle-2 size-3.5 shrink-0"
            aria-hidden="true"
          />
          <span class="truncate">{{ $t('file.uploaded') }}</span>
        </span>

        <Btn
          size="xs"
          icon="i-lucide:download size-3.5!"
          :aria-label="fileDownloadTitle ?? $t('file.download')"
          :tooltip="{ label: fileDownloadTitle ?? $t('file.download') }"
          class="shrink-0 text-muted hover:text-ink"
          @click.stop.prevent="handleDownload"
        />
      </div>

      <!-- Uploaded successfully (no download button) -->
      <div
        v-else-if="isUploaded"
        class="file-preview__status text-positive-ink"
      >
        <span
          class="i-lucide:check-circle-2 size-3.5 shrink-0"
          aria-hidden="true"
        />
        <span class="truncate">{{ $t('file.uploaded') }}</span>
      </div>

      <!-- To be uploaded -->
      <div
        v-else
        :title="$t('file.added')"
        class="file-preview__status text-subtle"
      >
        <span
          class="i-lucide:clock size-3.5 shrink-0"
          aria-hidden="true"
        />
        <span class="truncate">{{ $t('file.added') }}</span>
      </div>
    </div>

    <Dialog
      v-if="imageUrl"
      v-model="isLightboxOpen"
      manual
      :title="file.name"
      :ui="{ wrapper: 'items-center justify-center', base: 'max-w-[90vw] w-auto' }"
    >
      <div class="flex max-h-[75vh] items-center justify-center p-2">
        <img
          :src="imageUrl"
          :alt="file.name"
          class="max-h-[70vh] max-w-full rounded-custom object-contain"
        >
      </div>
    </Dialog>
  </div>
</template>

<style lang="scss" scoped>
.file-preview {
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--color-line);
  border-radius: var(--radius-custom);
  background-color: var(--color-surface);
  color: var(--color-ink);
  transition:
    border-color 150ms ease,
    box-shadow 150ms ease;

  &:hover {
    border-color: var(--color-field-border-hover);
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.08);
  }

  &.is-error {
    border-color: color-mix(in srgb, var(--color-danger) 55%, var(--color-line));
  }

  &__header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.375rem;
    padding: 0.5rem 0.5rem 0.375rem 0.625rem;
    min-width: 0;
  }

  &__heading {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
    gap: 0.125rem;
  }

  &__filename {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.8125rem;
    font-weight: 500;
    line-height: 1.25;
    color: var(--color-ink);
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    font-size: 0.6875rem;
    line-height: 1.2;
    color: var(--color-subtle);
  }

  &__ext {
    font-weight: 600;
    letter-spacing: 0.02em;
  }

  &__image {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 5.5rem;
    margin: 0 0.5rem 0.5rem;
    overflow: hidden;
    border: 1px solid var(--color-line-soft);
    border-radius: calc(var(--radius-custom) - 2px);
    background-color: var(--color-surface-muted);

    &.is-zoomable {
      cursor: zoom-in;
    }

    img {
      width: 100%;
      height: 100%;
      padding: 0.375rem;
      object-fit: contain;
      object-position: center;
    }
  }

  &__zoom-badge {
    position: absolute;
    right: 0.375rem;
    bottom: 0.375rem;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.5rem;
    height: 1.5rem;
    border: 1px solid var(--color-line);
    border-radius: var(--radius-custom);
    background-color: color-mix(in srgb, var(--color-surface) 88%, transparent);
    color: var(--color-ink);
    opacity: 0;
    transition: opacity 150ms ease;

    .file-preview__image:hover & {
      opacity: 1;
    }
  }

  &__icon-well {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    border: 1px solid var(--color-line-soft);
    border-radius: var(--radius-custom);
    background-color: var(--color-surface);
    color: var(--color-muted);

    &.is-image {
      color: var(--color-primary-ink);
    }
  }

  &__download {
    display: flex;
    align-items: center;
    min-height: 2.25rem;
    padding: 0.25rem 0.5rem;
    border-top: 1px solid var(--color-line-soft);
    background-color: color-mix(in srgb, var(--color-surface-alt) 80%, var(--color-surface));

    &.is-error {
      background-color: color-mix(in srgb, var(--color-danger) 10%, var(--color-surface));
    }
  }

  &__status {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    min-width: 0;
    font-size: 0.75rem;
    font-weight: 500;
    line-height: 1.2;
  }
}
</style>
