<script setup lang="ts" vapor>
// Types
import type { IPageTitleProps } from './types/page-title-props.type'

// Theme
import { pageTitleTheme } from './page-title.theme'

const props = withDefaults(defineProps<IPageTitleProps>(), {
  ...getComponentProps('pageTitle'),
})
const slots = useSlots()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('pageTitle', props)
})

// Layout
const hasContent = computed(() => {
  return (
    props.title
    || !!slots.default
    || !!slots.left
    || !!slots.right
    || !!slots.below
    || !!slots.prepend
    || !!slots.append
  )
})

const title = computed(() => {
  return typeof props.title === 'function' ? props.title() : props.title
})

// Styles
const theme = pageTitleTheme()

const ui = computed(() => {
  const own = mergedProps.value?.ui

  return {
    base: theme.base({ class: own?.base }),
    header: theme.header({ class: own?.header }),
    title: theme.title({ class: own?.title }),
  }
})
</script>

<template>
  <div
    v-if="hasContent"
    data-slot="page-title"
    :class="ui.base"
  >
    <div
      data-slot="header"
      :class="ui.header"
    >
      <slot name="left" />

      <h4
        data-slot="title"
        :class="ui.title"
      >
        <slot name="prepend" />

        <slot>
          {{ title }}
        </slot>

        <slot name="append" />
      </h4>

      <slot name="right" />
    </div>

    <slot name="below" />
  </div>
</template>
