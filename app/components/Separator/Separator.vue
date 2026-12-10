<script setup lang="ts" vapor>
// Types
import type { ISeparatorProps } from './types/separator-props.type'

// Theme
import { separatorTheme } from './separator.theme'

const props = withDefaults(defineProps<ISeparatorProps>(), {
  ...getComponentProps('separator'),
})

// Utils
const slots = useSlots()
const mergedProps = computed(() => getComponentMergedProps('separator', props))

// Layout
const orientation = computed(() => (props.vertical ? 'vertical' : 'horizontal'))
const hasLabel = computed(() => !!slots.default)

// Styles
const ui = computed(() => {
  const theme = separatorTheme({
    vertical: !!props.vertical,
    labeled: hasLabel.value,
    spaced: !!props.spaced,
    inset: !!props.inset,
  })

  return {
    base: theme.base({ class: mergedProps.value?.ui?.base }),
  }
})
</script>

<template>
  <span
    :role="decorative ? 'none' : 'separator'"
    :aria-orientation="decorative ? undefined : orientation"
    data-slot="separator"
    :data-orientation="orientation"
    :data-spaced="spaced || undefined"
    :data-inset="inset || undefined"
    :class="ui.base"
  >
    <slot>
      &#8203;
    </slot>
  </span>
</template>
