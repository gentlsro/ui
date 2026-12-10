<script setup lang="ts" vapor>
// Types
import type { IMenuConfirmationProps } from './types/menu-confirmation-props.type'

// Theme
import { cn } from '../../theme/tv'
import { menuConfirmationTheme } from './menu-confirmation.theme'

// Functions
import { useMenuUtils } from '../Menu/composables/useMenuUtils'

const props = withDefaults(defineProps<IMenuConfirmationProps>(), {
  ...getComponentProps('menuConfirmation'),
})
const emits = defineEmits<{
  (e: 'ok'): void
  (e: 'hide'): void
  (e: 'show'): void
  (e: 'beforeHide'): void
  (e: 'beforeShow'): void
}>()

// Utils
const { getMenuProps } = useMenuUtils()

const mergedProps = computed(() => {
  return getComponentMergedProps('menuConfirmation', props)
})

// Layout
const confirmBtnEl = useTemplateRef<{ focus: () => void }>('confirmBtnEl')
const isConfirmation = defineModel<boolean>({ default: false })

function handleConfirm() {
  emits('ok')

  if (!props.hasConfirmation) {
    menuEl.value?.hide()
  } else {
    isConfirmation.value = true

    nextTick(() => {
      menuEl.value?.recomputePosition()
    })
  }
}

// Menu
const menuEl = useTemplateRef('menuEl')
const menuProps = getMenuProps(props)

function handleMenuHide() {
  isConfirmation.value = false
  emits('hide')
}

function handleMenuShow() {
  if (props.focusConfirmButton) {
    nextTick(focusConfirmButton)
  }

  emits('show')
}

function focusConfirmButton() {
  confirmBtnEl.value?.focus()
}

defineExpose({
  focusConfirmButton,
  recomputeMenuPosition: () => menuEl.value?.recomputePosition(),
  hide: (force?: boolean) => menuEl.value?.hide(force),
  show: () => menuEl.value?.show(),
})

// Styles
const ui = computed(() => {
  const theme = menuConfirmationTheme()
  const { confirmationText, confirmBtn, ...panel } = mergedProps.value?.ui ?? {}

  return {
    confirmationText: theme.confirmationText({ class: confirmationText }),
    confirmBtn: theme.confirmBtn({ class: confirmBtn }),
    // (the panel's parts go on to the MenuProxy, the confirmation is at least 16rem wide and aligns header & body)
    panel: {
      ...panel,
      base: cn('h-auto w-auto min-w-64', panel.base),
      header: cn('py-2.5 pr-1.5 pl-3', panel.header),
      content: cn('gap-3 p-3', panel.content),
    },
  }
})
</script>

<template>
  <MenuProxy
    ref="menuEl"
    v-bind="menuProps"
    :ui="ui.panel"
    :title="menuProps.title ?? $t('general.confirmAction')"
    @show="handleMenuShow"
    @hide="handleMenuHide"
    @before-show="emits('beforeShow')"
    @before-hide="emits('beforeHide')"
  >
    <template
      v-if="$slots.trigger"
      #trigger="triggerSlotProps"
    >
      <slot
        name="trigger"
        v-bind="triggerSlotProps"
      />
    </template>

    <slot name="prepend" />

    <slot
      :is-confirmation="isConfirmation"
      :hide="() => menuEl?.hide()"
    >
      <div
        data-slot="confirmation-text"
        :class="ui.confirmationText"
      >
        {{ confirmationText || $t('general.confirmAction') }}
      </div>
    </slot>

    <slot name="append" />

    <Btn
      v-if="!isConfirmation && !noConfirmBtn"
      ref="confirmBtnEl"
      :label="$t('general.confirm')"
      data-cy="confirm-delete"
      data-slot="confirm-btn"
      :class="ui.confirmBtn"
      v-bind="mergedProps.confirmBtnProps"
      @click="handleConfirm"
    />
  </MenuProxy>
</template>
