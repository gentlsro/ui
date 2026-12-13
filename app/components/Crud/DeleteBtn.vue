<script setup lang="ts">
import type { ICrudConfirmationProps } from './types/crud-btn-props.type'

// Button options also fall through directly, e.g. <DeleteBtn size="sm" outlined />.
const props = defineProps<ICrudConfirmationProps>()

defineEmits<{
  delete: []
  show: []
  hide: []
  beforeShow: []
  beforeHide: []
}>()
</script>

<template>
  <CrudActionBtn
    v-bind="props"
    action="delete"
    :no-label="noLabel || !label"
    @confirm="$emit('delete')"
    @show="$emit('show')"
    @hide="$emit('hide')"
    @before-show="$emit('beforeShow')"
    @before-hide="$emit('beforeHide')"
  >
    <template
      v-if="$slots.trigger"
      #trigger="trigger"
    >
      <slot
        name="trigger"
        v-bind="trigger"
      />
    </template>
    <template
      v-if="$slots.confirmation"
      #confirmation
    >
      <slot name="confirmation" />
    </template>
    <slot />
  </CrudActionBtn>
</template>
