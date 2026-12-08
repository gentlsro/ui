<script setup lang="ts" vapor>
// Types
import type { IBadgeProps } from './types/badge-props.type'

// Theme
import { badgeTheme } from './badge.theme'

const props = withDefaults(defineProps<IBadgeProps>(), {
  ...getComponentProps('badge'),
})

const rootEl = useTemplateRef<HTMLDivElement>('rootEl')

defineExpose({ getRootElement: () => rootEl.value })

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('badge', props)
})

// Styles
const ui = computed(() => {
  const theme = badgeTheme({ inline: !!props.inline, color: props.color })

  return {
    base: theme.base({ class: mergedProps.value?.ui?.base }),
  }
})
</script>

<template>
  <div
    ref="rootEl"
    data-slot="badge"
    :data-inline="inline || undefined"
    :data-color="color"
    :class="ui.base"
  >
    <slot>
      {{ counter }}
    </slot>
  </div>
</template>
