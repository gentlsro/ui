<script setup lang="ts" vapor>
import type { NavigationTarget } from '../../types/navigation-target.type'

// Types
import type { ICrudBtnProps } from './types/crud-btn-props.type'

// Functions
import { getCrudBtnNameAttrs } from './functions/get-crud-btn-name-attrs'

type IProps = ICrudBtnProps & {
  to?: NavigationTarget
}

const props = withDefaults(defineProps<IProps>(), {
  ...getComponentProps('crudBtns', ['btnProps', 'loading']),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('crudBtns', props)
})

// Layout
const nameAttrs = computed(() => {
  return getCrudBtnNameAttrs(
    { noLabel: props.noLabel, btnProps: mergedProps.value.btnProps },
    $t('general.add'),
  )
})

const label = computed(() => {
  if (props.noLabel) {
    return
  }

  return props.label === false || props.label == null
    ? $t('general.add')
    : props.label
})
</script>

<template>
  <Btn
    preset="ADD"
    class="bg-primary text-on-primary!"
    :label
    :loading
    :disabled
    v-bind="{ ...nameAttrs, ...mergedProps.btnProps }"
    :to
    data-cy="add-button"
  />
</template>
