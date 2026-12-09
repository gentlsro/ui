<script setup lang="ts">
// The Selector's ui-sdk Combobox with its popup. A VDOM component on purpose: Combobox looks for its ComboboxContent
// among its child vnodes. One placed from a Vapor slot is not a vnode, so Combobox would first render a fallback popup
// of its `items`, and unmounting that fallback unbinds the real options (their highlight then never shows)
import { Combobox, ComboboxContent } from '@ui-sdk/vue/combobox'

defineOptions({ inheritAttrs: false })

defineProps<{
  /**
   * The ComboboxContent's props and attributes; everything else goes to the Combobox
   */
  contentProps: Record<string, unknown>
}>()
</script>

<template>
  <Combobox v-bind="$attrs">
    <ComboboxContent v-bind="contentProps">
      <slot />
    </ComboboxContent>
  </Combobox>
</template>
