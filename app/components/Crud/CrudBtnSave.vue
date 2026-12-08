<script setup lang="ts" vapor>
// Types
import type { ICrudBtnProps } from './types/crud-btn-props.type'

// Functions
import { getCrudBtnNameAttrs } from './functions/get-crud-btn-name-attrs'

const props = withDefaults(defineProps<ICrudBtnProps>(), {
  ...getComponentProps('crudBtns', ['btnProps', 'loading']),
})

defineEmits<{
  (e: 'save'): void
}>()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('crudBtns', props)
})

// Layout
const nameAttrs = computed(() => {
  return getCrudBtnNameAttrs(
    { noLabel: props.noLabel, btnProps: mergedProps.value.btnProps },
    $t('general.save'),
  )
})

const label = computed(() => {
  if (props.noLabel) {
    return
  }

  return props.label === false || props.label == null
    ? $t('general.save')
    : props.label
})
</script>

<template>
  <Btn
    preset="SAVE"
    :label
    :loading
    :disabled
    v-bind="{ ...nameAttrs, ...mergedProps.btnProps }"
    @click="$emit('save')"
  />
</template>
