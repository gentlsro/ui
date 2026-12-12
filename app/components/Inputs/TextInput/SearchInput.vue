<script setup lang="ts">
import { mergeProps } from 'vue'

// Types
import type { IInputEmits } from '../types/input-contract.type'
import type { ISearchInputExpose } from './types/search-input-expose.type'
import type { ITextInputProps } from './types/text-input-props.type'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ITextInputProps>(), {
  ...getComponentProps('searchInput'),
})

defineEmits<IInputEmits & {
  (e: 'enter', event: KeyboardEvent): void
}>()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('searchInput', props)
})

// Layout
const searchEl = useTemplateRef('searchEl')
const model = defineModel<ITextInputProps['modelValue']>()

defineExpose({
  clear: (shouldFocusAfterClear?: boolean) => searchEl.value?.clear(shouldFocusAfterClear),
  isTouched: () => searchEl.value?.isTouched() ?? false,
  getInputElement: () => searchEl.value?.getInputElement(),
  focus: (alignCursor, preventScroll) => searchEl.value?.focus(alignCursor, preventScroll),
  blur: () => searchEl.value?.blur(),
  select: () => searchEl.value?.select(),
} satisfies ISearchInputExpose)
</script>

<template>
  <TextInput
    ref="searchEl"
    v-bind="mergeProps($props, $attrs)"
    v-model="model"
    :ui="mergedProps.ui"
    :placeholder="placeholder || $t('general.search')"
    @blur="$emit('blur', $event)"
    @focus="$emit('focus')"
    @clear="$emit('clear')"
    @enter="$emit('enter', $event)"
  >
    <template
      v-if="$slots.label"
      #label="labelProps"
    >
      <slot
        name="label"
        v-bind="labelProps"
      />
    </template>

    <template #prepend="slotProps">
      <slot
        name="prepend"
        v-bind="slotProps"
      />
      <div
        v-if="!$slots.prepend"
        data-slot="search-icon"
        class="i-lucide:search ml-2 text-muted"
        aria-hidden="true"
      />
    </template>

    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>

    <template
      v-if="$slots.append"
      #append="slotProps"
    >
      <slot
        name="append"
        v-bind="slotProps"
      />
    </template>

    <template
      v-if="$slots.tooltip"
      #tooltip
    >
      <slot name="tooltip" />
    </template>
  </TextInput>
</template>
