<script setup lang="ts">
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
  controlAttrs,
  validationResult,
  errors,
  focus,
  blur,
  clear,
  getInputElement,
  isTouched,
  handleFocus,
  handleKeydown,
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

defineExpose({ focus, blur, clear, getInputElement, isTouched })
</script>

<template>
  <Field
    ref="fileFieldEl"
    v-bind="mergeProps(fieldProps, $attrs)"
    :validation="validationResult"
    :errors
    :ui="mergedProps.ui"
    :model-value="model"
    :control-attrs
    has-content
    class="file-input"
    :class="{ 'dragged-over': isOverDropZone }"
    @focus="handleFocus"
    @blur="emits('blur')"
    @keydown="handleKeydown"
  >
    <template
      v-if="$slots.append"
      #append
    >
      <slot
        name="append"
        :focus
        :clear
      />
    </template>

    <template
      v-if="$slots.prepend"
      #prepend
    >
      <slot
        name="prepend"
        :focus
        :clear
      />
    </template>

    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>

    <template
      v-if="$slots.label"
      #label="labelProps"
    >
      <slot
        name="label"
        v-bind="labelProps"
      />
    </template>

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
      <!-- (custom content shows its own prompt) -->
      <FileInputEmpty v-if="!multi && !model?.length && !$slots.default" />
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
