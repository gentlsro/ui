<script setup lang="ts">
import type { ICrudConfirmationProps } from './types/crud-btn-props.type'

// Preserve the labeled CRUD API for existing callers. DeleteBtn itself defaults to icon-only.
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
  <DeleteBtn
    v-bind="props"
    :label="label || $t('general.delete')"
    @delete="$emit('delete')"
    @show="$emit('show')"
    @hide="$emit('hide')"
    @before-show="$emit('beforeShow')"
    @before-hide="$emit('beforeHide')"
  >
    <template
      v-if="$slots.confirmation"
      #confirmation
    >
      <slot name="confirmation" />
    </template>
    <slot />
  </DeleteBtn>
</template>
