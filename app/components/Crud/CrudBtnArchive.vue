<script setup lang="ts">
import type { ICrudConfirmationProps } from './types/crud-btn-props.type'

type IProps = ICrudConfirmationProps & { isArchived?: boolean }

const props = defineProps<IProps>()
defineEmits<{ archive: [] }>()

const button = computed(() => {
  const { isArchived: _isArchived, ...rest } = props

  return rest
})
</script>

<template>
  <CrudActionBtn
    v-bind="button"
    :action="isArchived ? 'restore' : 'archive'"
    @confirm="$emit('archive')"
  >
    <template #confirmation>
      <slot name="confirmation" />
    </template>
  </CrudActionBtn>
</template>
