<script setup lang="ts">
// A List row as a ui-sdk combobox option: the combobox gives it its id, role, highlight and press; the row's own
// `data-selected` (`"true"`/`"false"`, which the theme reads) wins over the part's.
// A VDOM component: the part binds its element through vnode hooks, which a Vapor template does not run
import { mergeProps } from 'vue'
import { ComboboxItem } from '@ui-sdk/vue/combobox'

defineOptions({ inheritAttrs: false })

defineProps<{
  value: string
  label: string

  /**
   * The option's place among the combobox's items (group rows left out), for unmounted options
   */
  index: number
  disabled?: boolean
}>()
</script>

<template>
  <ComboboxItem
    :value
    :label
    :index
    :disabled
  >
    <template #render="{ props: partProps }">
      <div
        v-bind="mergeProps($attrs, partProps, { 'data-selected': $attrs['data-selected'] })"
      >
        <slot />
      </div>
    </template>
  </ComboboxItem>
</template>
