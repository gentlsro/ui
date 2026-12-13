<script setup lang="ts">
import { mergeProps } from 'vue'
import type { ICrudConfirmationProps } from './types/crud-btn-props.type'
import { crudConfirmationTheme } from './crud.theme'
import { getCrudBtnNameAttrs } from './functions/get-crud-btn-name-attrs'

type IProps = ICrudConfirmationProps & { action: 'delete' | 'archive' | 'restore' }

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IProps>(), {
  ...getComponentProps('crudBtns', ['btnProps', 'loading']),
})

const emit = defineEmits<{
  confirm: []
  show: []
  hide: []
  beforeShow: []
  beforeHide: []
}>()

const mergedProps = computed(() => getComponentMergedProps('crudBtns', props))

const actionName = computed(() => {
  if (props.action === 'delete') {
    return $t('general.delete')
  }

  return props.action === 'archive' ? $t('general.archive') : $t('general.restore')
})

const question = computed(() => {
  if (props.action === 'delete') {
    return $t('general.deleteItemConfirmation')
  }

  return props.action === 'archive' ? $t('crud.archiveItem') : $t('crud.restoreItem')
})

const button = computed(() => {
  const btnProps = mergedProps.value.btnProps
  const label = typeof props.label === 'function' ? props.label() : props.label
  const preset = { delete: 'TRASH', archive: 'ARCHIVE', restore: 'RESTORE' } as const

  return {
    preset: preset[props.action],
    label: props.noLabel ? undefined : label || actionName.value,
    disabled: props.disabled,
    loading: props.loading,
    ...getCrudBtnNameAttrs({ noLabel: props.noLabel, btnProps }, actionName.value),
    ...btnProps,
  }
})

const ui = computed(() => {
  const theme = crudConfirmationTheme({ action: props.action })
  const own = props.menuProps?.ui

  return {
    icon: theme.icon(),
    trigger: theme.trigger(),
    menu: {
      ...own,
      base: theme.base({ class: own?.base }),
      confirmationText: theme.confirmationText({ class: own?.confirmationText }),
      confirmBtn: theme.confirmBtn({ class: own?.confirmBtn }),
    },
  }
})

function confirm() {
  if (!button.value.disabled && !button.value.loading) {
    emit('confirm')
  }
}
</script>

<template>
  <slot
    v-if="noConfirm"
    name="trigger"
    :props="{ onClick: confirm }"
  >
    <Btn
      v-bind="mergeProps(button, $attrs)"
      :data-cy="action === 'delete' ? 'delete-button' : undefined"
      @click.stop="confirm"
    >
      <slot />
    </Btn>
  </slot>

  <MenuConfirmation
    v-else
    placement="bottom-end"
    focus-confirm-button
    title=""
    :dialog-title="menuProps?.title ? undefined : actionName"
    :confirmation-text="confirmationText ?? question"
    v-bind="menuProps"
    :ui="ui.menu"
    @show="emit('show')"
    @before-show="emit('beforeShow')"
    @hide="emit('hide')"
    @before-hide="emit('beforeHide')"
    @ok="confirm"
  >
    <template #trigger="{ props: triggerProps }">
      <slot
        name="trigger"
        :props="triggerProps"
      >
        <Btn
          v-bind="mergeProps(button, $attrs, triggerProps)"
          :class="ui.trigger"
          :data-cy="action === 'delete' ? 'delete-button' : undefined"
        >
          <slot />
        </Btn>
      </slot>
    </template>

    <template #prepend>
      <span
        :data-slot="`${action}-icon`"
        :class="ui.icon"
        aria-hidden="true"
      />
    </template>

    <template
      v-if="$slots.confirmation"
      #default
    >
      <slot name="confirmation" />
    </template>
  </MenuConfirmation>
</template>
