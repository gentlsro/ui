<script setup lang="ts">
import { handleDownloadFile } from '#imports'

// Constants
import { ICON_BY_FILE_EXTENSION } from './constants/icon-by-file-extension'

type IProps = {
  actions?: {
    download?: boolean
    remove?: boolean
  }
  downloadUrl?: string
  editable?: boolean
  file: IFile
}

const props = defineProps<IProps>()
defineEmits<{
  (e: 'remove'): void
}>()

function getFileExtension(filename: string) {
  return filename.split('.').reverse()[0]
}

// Actions
const actionsDefault = ref({
  download: true,
  remove: true,
})

const actions = computed(() => ({
  ...actionsDefault.value,
  ...props.actions,
}))

const fileUrl = computed(() => getLocalImageUrl(props.file.path))

const icon = computed(() => {
  const ext = getFileExtension(props.file.name ?? '')

  const icon
    = ICON_BY_FILE_EXTENSION[ext as keyof typeof ICON_BY_FILE_EXTENSION]
      || 'i-lucide:file-image'

  return icon
})

const imageUrl = computed(() => {
  const isImage = (props.file.type ?? '').startsWith('image/')

  if (isImage) {
    return fileUrl.value
  }

  return null
})
</script>

<template>
  <div class="file-preview">
    <!-- Header -->
    <div class="file-preview--header">
      <span class="self-center text-sm tracking-wide text-ca line-clamp-2">
        {{ file.name }}
      </span>

      <div class="flex">
        <!-- Remove -->
        <MenuConfirmation
          v-if="editable && actions.remove"
          :title="$t('file.remove')"
          @ok="$emit('remove')"
        >
          <template #trigger="{ props: triggerProps }">
            <Btn
              size="xs"
              preset="TRASH"
              :aria-label="$t('file.remove')"
              class="self-start"
              v-bind="triggerProps"
            />
          </template>
        </MenuConfirmation>
      </div>
    </div>

    <!-- Body -->
    <div class="file-preview--image">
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

    <!-- DOWNLOAD -->
    <Btn
      v-if="actions.download"
      size="sm"
      class="w-full self-start"
      :rounded="false"
      icon="i-material-symbols:download"
      :label="$t('file.download')"
      @click.stop.prevent="handleDownloadFile(file, { url: downloadUrl ?? fileUrl })"
    />
  </div>
</template>

<style lang="scss" scoped>
.file-preview {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  align-items: center;
  width: 100%;
  height: 100%;
  border: 1px dotted light-dark(rgb(var(--color-border-rgb, 212 212 212)), rgb(var(--color-border-rgb, 82 82 82)));
  border-radius: var(--radius-xl);
  color: light-dark(rgb(var(--color-text-muted-rgb, 82 82 82)), rgb(var(--color-text-muted-rgb, 163 163 163)));
  background-color: white;

  &--header {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    column-gap: 0.5rem;
    width: 100%;
    padding: 0.25rem 0.5rem 0.5rem;
  }

  &--image {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 0.75rem 1rem;

    img {
      height: 5rem;
      border-radius: var(--radius-xl);
      object-fit: cover;
      object-position: center;
    }
  }
}

.dark .file-preview {
  background-color: var(--color-darker);
}
</style>
