<script setup lang="ts" vapor>
// Types
import type { ICrudBtnProps } from './types/crud-btn-props.type'

// Functions
import { getCrudBtnNameAttrs } from './functions/get-crud-btn-name-attrs'

type IProps = ICrudBtnProps & { isArchived?: boolean }

const props = withDefaults(defineProps<IProps>(), {
  ...getComponentProps('crudBtns', ['btnProps', 'loading']),
})

defineEmits<{
  (e: 'archive'): void
}>()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('crudBtns', props)
})

// Layout
const nameAttrs = computed(() => {
  return getCrudBtnNameAttrs(
    { noLabel: props.noLabel, btnProps: mergedProps.value.btnProps },
    props.isArchived ? $t('general.restore') : $t('general.archive'),
  )
})

const label = computed(() => {
  if (props.noLabel) {
    return
  }

  if (props.label) {
    return props.label
  }

  return props.isArchived
    ? $t('general.restore')
    : $t('general.archive')
})

const btnEl = useTemplateRef<{ element?: HTMLElement }>('btnEl')
const menuTarget = () => btnEl.value?.element
</script>

<template>
  <Btn
    ref="btnEl"
    :preset="isArchived ? 'RESTORE' : 'ARCHIVE'"
    :label
    :loading
    :disabled
    v-bind="{ ...nameAttrs, ...mergedProps.btnProps }"
  />

  <MenuConfirmation
    :target="menuTarget"
    :reference-target="menuTarget"
    placement="bottom"
    :title="label"
    @ok="$emit('archive')"
  >
    <slot name="confirmation" />
  </MenuConfirmation>
</template>
