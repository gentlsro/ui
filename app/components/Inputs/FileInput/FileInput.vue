<script setup lang="ts" vapor>
import { mergeProps } from 'vue'

// Types
import type { IFileInputProps } from './types/file-input-props.type'
import type { IFileInputEmits } from './types/file-input-emits.type'

// Functions
import { useFileInput } from './functions/useFileInput'
import { useFieldUtils } from '../../Field/functions/useFieldUtils'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IFileInputProps>(), {
  ...getComponentProps('fileInput'),
})

const emits = defineEmits<IFileInputEmits>()

// Utils
const { getFieldProps } = useFieldUtils()

// Layout
const model = defineModel<IFileInputProps['modelValue']>({ default: () => [] })

const {
  fileFieldEl,
  fileInputEl,
  isOverDropZone,
  handleRemoveFile,
  openFileDialog,
} = useFileInput({ model, props, emit: emits })

const mergedProps = computed(() => {
  return getComponentMergedProps('fileInput', props)
})

// Layout
const fieldProps = getFieldProps(props)
</script>

<template>
  <Field
    ref="fileFieldEl"
    v-bind="mergeProps(fieldProps, $attrs)"
    :ui="mergedProps.ui"
    :model-value="model"
    has-content
    class="file-input"
    :class="{ 'dragged-over': isOverDropZone }"
  >
    <slot
      :open-file-dialog
      :is-over-drop-zone
      :remove-file="handleRemoveFile"
    >
      <FileInputInner
        v-bind="$props"
        :ui="mergedProps.ui"
        :model-value="model"
        :is-over-drop-zone
        :file-remove-fnc="handleRemoveFile"
        :open-file-dialog
      />
    </slot>

    <slot
      name="empty"
      :open-file-dialog
      :is-over-drop-zone
    >
      <FileInputEmpty v-if="!multi && !model?.length" />
    </slot>

    <input
      ref="fileInputEl"
      type="file"
      class="hidden"
      tabindex="-1"
      @click.stop
    >
  </Field>
</template>

<style lang="scss" scoped>
.file-input {
  min-width: 12.5rem;
}
</style>
