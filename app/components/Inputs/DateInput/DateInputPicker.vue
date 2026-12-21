<script setup lang="ts">
// Types
import type { IDateInputProps } from './types/date-input-props.type'

type IProps = Pick<IDateInputProps, 'allowedDays' | 'disabledDays' | 'utc'> & {
  /** The input the picker is positioned against */
  inputEl?: HTMLElement | null

  /** The input's id: its picker and its wrapper are found by it */
  inputId: string

  modelValue?: Datetime
}

// The calendar of a DateInput with the popup around it, in one chunk loaded on the first opening
defineProps<IProps>()

defineEmits<{
  (e: 'update:modelValue', value: Temporal.PlainDate): void
  (e: 'beforeHide'): void
  (e: 'hide'): void
}>()

// Layout
const isOpen = ref(false)
const menuProxyEl = useTemplateRef('menuProxyEl')
const datePickerEl = useTemplateRef('datePickerEl')

defineExpose({
  isOpen,
  show: () => menuProxyEl.value?.show(),
  hide: (force?: boolean) => menuProxyEl.value?.hide(force),
  focus: () => datePickerEl.value?.focus(),
  sync: () => datePickerEl.value?.sync(),
})
</script>

<template>
  <MenuProxy
    ref="menuProxyEl"
    v-model="isOpen"
    manual
    position="center"
    placement="bottom-start"
    no-uplift
    :fit="false"
    :reference-target="inputEl"
    :ignore-click-outside="[`#${inputId}-wrapper [data-focusable]`]"
    class="h-auto! w-auto! max-w-[400px]! min-w-[280px]!"
    :ui="{ content: 'p-0' }"
    data-onboarding="date-picker-menu"
    :data-picker-for="inputId"
    @before-hide="$emit('beforeHide')"
    @hide="$emit('hide')"
  >
    <DatePicker
      ref="datePickerEl"
      :model-value="modelValue"
      :allowed-days
      :disabled-days
      :utc
      @mousedown.stop.prevent
      @update:model-value="$emit('update:modelValue', $event)"
    />
  </MenuProxy>
</template>
