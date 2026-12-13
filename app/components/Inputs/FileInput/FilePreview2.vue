<script setup lang="ts">
import type { Required } from 'utility-types'
import { FileModel } from '#imports'

// Constants
import { IMAGE_TYPES } from './constants/image-types'
import { VIDEO_TYPES } from './constants/video-types'
import { ICON_BY_FILE_TYPE } from './constants/icon-by-file-type'

type IProps = {
  downloadUrl?: string
  editable?: boolean
  file: FileModel | IFile
  noDownloadButton?: boolean
}

const props = defineProps<IProps>()
defineEmits<{
  (e: 'remove'): void
}>()

// Utils
const { formatBytes } = useNumber()

// Layout
const isPreviewOpen = ref(false)
const isMounted = ref(false)
onMounted(() => isMounted.value = true)

watch(() => props.file, () => isPreviewOpen.value = false)

const icon = computed(() => {
  const icon = ICON_BY_FILE_TYPE[props.file.type as keyof typeof ICON_BY_FILE_TYPE]
    || 'i-lucide:file'

  return icon
})

const size = computed(() => {
  return props.file instanceof FileModel
    ? formatBytes(props.file.file.size)
    : formatBytes(props.file.size ?? 0)
})

// Own one browser URL per local media file and revoke it on replacement/disposal.
const localMediaUrl = useObjectUrl(() => {
  if (
    isMounted.value
    && props.file instanceof FileModel
    && (IMAGE_TYPES.includes(props.file.type ?? '') || VIDEO_TYPES.includes(props.file.type ?? ''))
  ) {
    return props.file.file
  }
})

const imageUrl = computed(() => {
  if (!IMAGE_TYPES.includes(props.file.type ?? '')) {
    return null
  }

  return props.file instanceof FileModel
    ? localMediaUrl.value
    : getLocalImageUrl(props.file.path)
})

const videoUrl = computed(() => {
  if (!VIDEO_TYPES.includes(props.file.type ?? '')) {
    return null
  }

  return props.file instanceof FileModel
    ? localMediaUrl.value
    : getLocalImageUrl(props.file.path)
})

const generatedDownloadUrl = computedAsync(async () => {
  if (props.noDownloadButton) {
    return
  }

  const file = props.file instanceof FileModel
    ? props.file.uploadedFile
    : props.file as Required<IFile, 'name' | 'path'>

  if (!file) {
    return
  }

  const name = 'name' in file ? file.name : file.newFilename
  const path = 'path' in file ? file.path : file.filepath

  return await handleDownloadFile(
    { name, path },
    { returnUrlOnly: true },
  )
})
const downloadUrl = computed(() => {
  return props.noDownloadButton
    ? undefined
    : props.downloadUrl ?? generatedDownloadUrl.value
})
</script>

<template>
  <div class="file-preview">
    <div class="file-preview__header">
      <!-- Icon -->
      <div class="i-material-symbols:attachment text-ca shrink-0" />

      <div class="flex grow flex-col overflow-auto">
        <!-- Filename -->
        <span class="file-preview__filename">
          {{ file?.name }}
        </span>

        <!-- Meta -->
        <div class="file-preview__meta">
          <!-- Size -->
          <span>{{ size }}</span>

          <template v-if="downloadUrl">
            <Separator vertical />

            <!-- Download -->
            <UILink
              class="link"
              :to="downloadUrl"
              external
              download
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ $t('general.download') }}
            </UILink>
          </template>
        </div>
      </div>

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
      <!-- Image preview -->
      <img
        v-if="imageUrl"
        :src="imageUrl"
        :alt="file.name"
        class="file-preview__thumbnail"
        @click.stop.prevent="isPreviewOpen = true"
        @mousedown.stop.prevent
      >

      <!-- Video preview -->
      <video
        v-else-if="videoUrl"
        :src="videoUrl"
        controls
        muted
        loop
        playsinline
        class="file-preview__video"
      />

      <!-- Icon -->
      <div
        v-else
        class="h-10 w-10"
        :class="icon"
      />

      <!-- Upload state -->
      <div
        v-if="file instanceof FileModel && !file.isUploaded"
        class="file-preview__state"
      >
        <!-- Upload failed -->
        <template v-if="file.hasError">
          <div class="i-lucide:x text-danger h-12 w-12" />

          <span class="text-sm tracking-wide text-ca text-center">
            {{ $t('file.uploadFailed') }}
          </span>

          <Btn
            size="xs"
            class="text-danger"
            :label="$t('file.remove')"
            @click.stop.prevent="$emit('remove')"
          />
        </template>

        <!-- To be uploaded -->
        <template v-else-if="!file.isUploading && !file.isUploaded">
          <div class="i-lucide:cloud-upload text-ca h-12 w-12" />

          <p class="tracking-wide text-ca text-[0.8125rem]/5">
            {{ $t('file.added') }}
          </p>

          <span class="-mt-4 tracking-wide text-ca text-[0.6875rem]/4">
            {{ formatBytes(file.file.size) }}
          </span>

          <Btn
            size="xs"
            class="text-danger"
            :label="$t('file.remove')"
            @click.stop.prevent="$emit('remove')"
          />
        </template>

        <!-- Uploading -->
        <CircleProgress
          v-else
          :size="80"
          :progress="file.uploadProgress"
        />
      </div>

      <!-- Overlay -->
      <div
        v-if="imageUrl"
        class="file-preview__overlay"
      >
        <div class="i-lucide:eye text-[1.5rem]" />
      </div>
    </div>

    <!-- Image preview dialog -->
    <Dialog
      v-model="isPreviewOpen"
      :ui="{ wrapper: 'items-center justify-center', base: 'h-auto w-auto' }"
    >
      <img
        v-if="imageUrl"
        :src="imageUrl"
        :alt="file.name"
        class="w-auto h-auto"
      >
    </Dialog>
  </div>
</template>

<style lang="scss" scoped>
.file-preview {
  display: grid;
  grid-template-rows: auto 1fr;
  gap: 0.5rem;
  align-items: center;
  width: 100%;
  height: 100%;
  max-width: 20rem;
  border: 1px dotted light-dark(rgb(var(--color-border-rgb, 212 212 212)), rgb(var(--color-border-rgb, 82 82 82)));
  border-radius: var(--radius-xl);
  color: light-dark(rgb(var(--color-text-muted-rgb, 82 82 82)), rgb(var(--color-text-muted-rgb, 163 163 163)));

  &__filename {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    font-size: 0.75rem;
    line-height: 1.25;
    letter-spacing: 0.025em;
    color: black;
    overflow-wrap: break-word;
  }

  &__meta {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    gap: 0.25rem;
    align-items: center;
    font-size: 0.625rem;
    line-height: 1.25;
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
    padding: 0.25rem 0.5rem;
    overflow: auto;
  }

  &__image {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    min-height: 5rem;
    padding: 0.25rem;
    overflow: auto;

    img {
      border-radius: var(--radius-xl);
      object-fit: cover;
      object-position: center;
    }
  }

  &__thumbnail {
    max-width: 15rem;
    aspect-ratio: 16 / 9;
    cursor: pointer;
    object-fit: contain;
  }

  &__video {
    width: 25rem;
    border-radius: var(--radius-custom);
  }

  &__state {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0.5rem;
    border-radius: var(--radius-xl);
    background-color: white;
  }

  &__overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    border-radius: var(--radius-custom);
    visibility: hidden;
    pointer-events: none;
  }

  &:hover {
    box-shadow: 0 0 4px 2px light-dark(rgb(212 212 212 / 0.5), rgb(64 64 64 / 0.3));
    color: #222222;

    .file-preview__overlay {
      visibility: visible;
      background-color: color-mix(in srgb, var(--color-darker) 15%, transparent);
    }
  }
}

.dark .file-preview {
  &__filename {
    color: white;
  }

  &__state {
    background-color: var(--color-darker);
  }

  &:hover {
    color: #f6f6f6;
  }
}
</style>
