<script setup lang="ts" vapor>
import type { CSSProperties } from 'vue'
import { mergeProps } from 'vue'

// Types
import type { ICrudBtnProps } from './types/crud-btn-props.type'

import type { IMenuConfirmationProps } from '../MenuConfirmation/types/menu-confirmation-props.type'

// Theme
import { cn } from '../../theme/tv'

// Functions
import { getCrudBtnNameAttrs } from './functions/get-crud-btn-name-attrs'

type IProps = ICrudBtnProps & {
  noConfirm?: boolean
  confirmationText?: string
  menuProps?: IMenuConfirmationProps & { class?: ClassType, style?: CSSProperties }
}

// Two roots (plain Btn or a confirmation): the consumer's attributes go to the Btn
defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IProps>(), {
  ...getComponentProps('crudBtns', ['btnProps', 'loading']),
})

defineEmits<{
  (e: 'delete'): void
  (e: 'show'): void
  (e: 'hide'): void
  (e: 'before-show'): void
  (e: 'before-hide'): void
}>()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('crudBtns', props)
})

// Layout
const nameAttrs = computed(() => {
  return getCrudBtnNameAttrs(
    { noLabel: props.noLabel, btnProps: mergedProps.value.btnProps },
    $t('general.delete'),
  )
})

const label = computed(() => {
  if (props.noLabel) {
    return
  }

  return props.label === false || props.label == null
    ? $t('general.delete')
    : props.label
})

// The confirmation grows with its content (a Dialog on small screens has a fixed height)
const menuUi = computed(() => {
  return { ...props.menuProps?.ui, base: cn('h-auto', props.menuProps?.ui?.base) }
})

const btnProps = computed(() => {
  return {
    icon: 'i-iconamoon:trash',
    label: label.value,
    loading: props.loading,
    disabled: props.disabled,
    ...nameAttrs.value,
    ...mergedProps.value.btnProps,
  }
})
</script>

<template>
  <!-- (kept out of the keyboard order with tabindex -1, as before) -->
  <Btn
    v-if="noConfirm"
    v-bind="mergeProps(btnProps, $attrs)"
    tabindex="-1"
    data-cy="delete-button"
    @click="$emit('delete')"
  >
    <slot />
  </Btn>

  <MenuConfirmation
    v-else
    :title="$t('general.delete')"
    placement="bottom-start"
    focus-confirm-button
    :confirmation-text
    v-bind="menuProps"
    :ui="menuUi"
    @show="$emit('show')"
    @before-show="$emit('before-show')"
    @hide="$emit('hide')"
    @before-hide="$emit('before-hide')"
    @ok="$emit('delete')"
  >
    <template #trigger="{ props: triggerProps }">
      <Btn
        v-bind="mergeProps(btnProps, $attrs, triggerProps)"
        tabindex="-1"
        data-cy="delete-button"
      >
        <slot />
      </Btn>
    </template>

    <slot name="confirmation" />
  </MenuConfirmation>
</template>
