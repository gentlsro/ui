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

const actionTitle = computed(() => {
  if (typeof props.label === 'function') {
    const resolved = props.label()

    if (resolved) {
      return String(resolved)
    }
  } else if (props.label) {
    return String(props.label)
  }

  return props.isArchived
    ? $t('general.restore')
    : $t('general.archive')
})

const label = computed(() => {
  if (props.noLabel) {
    return
  }

  return actionTitle.value
})
</script>

<template>
  <MenuConfirmation
    placement="bottom"
    :title="actionTitle"
    @ok="$emit('archive')"
  >
    <template #trigger="{ props: triggerProps }">
      <Btn
        :preset="isArchived ? 'RESTORE' : 'ARCHIVE'"
        :label
        :loading
        :disabled
        v-bind="{ ...nameAttrs, ...mergedProps.btnProps, ...triggerProps }"
      />
    </template>

    <slot name="confirmation" />
  </MenuConfirmation>
</template>
