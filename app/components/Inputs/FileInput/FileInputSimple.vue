<script setup lang="ts" vapor>
import { mergeProps } from 'vue'

// Types
import type { IFileInputProps } from './types/file-input-props.type'
import type { IFileInputEmits } from './types/file-input-emits.type'

// Functions
import { useFileInput } from './functions/useFileInput'
import { useFieldUtils } from '../../Field/functions/useFieldUtils'

// Constants
import { inputAddonClass } from '../../InputWrapper/input-wrapper.theme'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IFileInputProps>(), {
  ...getComponentProps('fileInputSimple'),
})

const emits = defineEmits<IFileInputEmits>()

// Utils
const {
  getFieldProps,
  handleFocusOrClick,
  handleBlur,
  handleClickWrapper,
  handlePointerDown,
} = useFieldUtils({
  props,
  emit: event => event === 'focus' ? emits('focus') : emits('blur'),
  onFocus: handleOpenDialog,
  getElement: () => fileFieldEl.value?.controlElement,
})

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
  return getComponentMergedProps('fileInputSimple', props)
})

// Layout
const fieldProps = getFieldProps(props)

function handleOpenDialog(ev?: PointerEvent | FocusEvent) {
  if (!(ev instanceof FocusEvent)) {
    openFileDialog()
  }
}

// Styles - append
const appendClass = computed(() => inputAddonClass(mergedProps.value.ui))
</script>

<template>
  <Field
    ref="fileFieldEl"
    v-bind="mergeProps(fieldProps, $attrs)"
    :ui="mergedProps.ui"
    :model-value="model"
    :has-content="!!model?.length"
    class="file-input-simple"
    :class="{ 'dragged-over': isOverDropZone }"
    .focus="handleFocusOrClick"
    @focus="handleFocusOrClick"
    @blur="handleBlur"
    @pointerdown="handlePointerDown"
    @click="handleClickWrapper"
  >
    <FileInputSimpleInner
      v-bind="$props"
      :ui="mergedProps.ui"
      :model-value="model"
      :file-remove-fnc="handleRemoveFile"
      :open-file-dialog
      :no-download-button
    />

    <input
      ref="fileInputEl"
      type="file"
      class="hidden"
      tabindex="-1"
      @click.stop
    >

    <template #append>
      <div
        :class="appendClass"
      >
        <Btn
          icon="i-material-symbols:attachment"
          :aria-label="$t('file.add')"
          size="sm"
          :disabled="readonly || disabled"
          disable-style="flat"
          @click.stop.prevent="openFileDialog()"
        />
      </div>
    </template>
  </Field>
</template>

<style lang="scss" scoped>
.file-input-simple {
  min-width: 12.5rem;

  &.dragged-over :deep(.input-wrapper-border) {
    border-style: dashed;
    border-color: var(--color-primary);
    background-color: color-mix(in srgb, var(--color-primary) 8%, transparent);
  }
}
</style>
