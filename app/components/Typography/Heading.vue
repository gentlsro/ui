<script setup lang="ts" vapor>
// Types
import type { IHeadingProps } from './types/heading-props.type'

// Theme
import { headingTheme } from './heading.theme'

const props = withDefaults(defineProps<IHeadingProps>(), {
  ...getComponentProps('heading'),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('heading', props)
})

// Styles
const ui = computed(() => {
  const theme = headingTheme({ filled: !!props.filled })

  return {
    base: theme.base({ class: mergedProps.value?.ui?.base }),
  }
})
</script>

<template>
  <component
    :is="`h${level ?? 6}`"
    data-slot="heading"
    :data-filled="filled || undefined"
    :data-highlighted="(highlighted && !filled) || undefined"
    :class="ui.base"
  >
    <slot />
  </component>
</template>

<style scoped>
[data-slot='heading'][data-highlighted]::before {
  content: '';
  position: absolute;
  bottom: -0.5rem;
  left: 0;
  width: 90%;
  height: 0.25rem;
  border-radius: 9999px;
  background-image: linear-gradient(to right, var(--color-primary-ink), transparent);
}
</style>
