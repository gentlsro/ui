<script setup lang="ts" vapor>
// Types
import type { IMenuConfirmationProps } from './types/menu-confirmation-props.type'

// Constants
import { MENU_CONFIRMATION_DEFAULT_PROPS } from './constants/menu-confirmation-default-props.constant'

// Functions
import { useMenuUtils } from '../Menu/composables/useMenuUtils'

const props = withDefaults(defineProps<IMenuConfirmationProps>(), {
  ...getComponentProps('menuConfirmation'),
})
const emits = defineEmits<{
  (e: 'ok'): void
  (e: 'hide'): void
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
}

function focusConfirmButton() {
  confirmBtnEl.value?.focus()
}

defineExpose({
  focusConfirmButton,
  recomputeMenuPosition: () => menuEl.value?.recomputePosition(),
  hide: () => menuEl.value?.hide(),
  show: () => menuEl.value?.show(),
})

// Styles - confirmBtn
const confirmBtnClass = computed(() => {
  return mergedProps.value?.ui?.confirmBtnClass?.({
    defaults: MENU_CONFIRMATION_DEFAULT_PROPS.ui.confirmBtnClass(),
  })
})

const confirmBtnStyle = computed(() => {
  return mergedProps.value?.ui?.confirmBtnStyle?.()
})

// Styles - confirmationText
const confirmationTextClass = computed(() => {
  return mergedProps.value?.ui?.confirmationTextClass?.({
    defaults: MENU_CONFIRMATION_DEFAULT_PROPS.ui.confirmationTextClass(),
  })
})

const confirmationTextStyle = computed(() => {
  return mergedProps.value?.ui?.confirmationTextStyle?.()
})
</script>

<template>
  <MenuProxy
    ref="menuEl"
    v-bind="menuProps"
    min-w="60"
    position="top"
    :title="menuProps.title ?? $t('general.confirmAction')"
    @show="handleMenuShow"
    @hide="handleMenuHide"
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
        :class="confirmationTextClass"
        :style="confirmationTextStyle"
      >
        {{ confirmationText || $t('general.confirmAction') }}
      </div>
    </slot>

    <slot name="append" />

    <Btn
      v-if="!isConfirmation && !noConfirmBtn"
      ref="confirmBtnEl"
      :label="$t('general.confirm')"
      bg="primary"
      color="on-primary"
      data-cy="confirm-delete"
      :class="confirmBtnClass"
      :style="confirmBtnStyle"
      v-bind="confirmBtnProps"
      @click="handleConfirm"
    />
  </MenuProxy>
</template>
