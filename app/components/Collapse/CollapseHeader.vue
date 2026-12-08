<script setup lang="ts" vapor>
// Types
import type { ICollapseProps } from './types/collapse-props.type'

// Theme
import { collapseTheme } from './collapse.theme'

type IProps = Pick<ICollapseProps, 'title' | 'subtitle' | 'icon' | 'loading' | 'ui' | 'noExpandIcon'>
  & {
    isOpen: boolean

    /** With a listener, the header is the toggle button: focusable, Enter/Space, aria-expanded */
    onClick?: (event: MouseEvent) => void
  }

const props = defineProps<IProps>()

defineSlots<{
  left?: () => any
  icon?: () => any
  title?: () => any
  subtitle?: () => any
  right?: () => any
  append?: () => any
  expandIcon?: () => any
}>()

// Layout
const title = computed(() => typeof props.title === 'function' ? props.title() : props.title)
const subtitle = computed(() => typeof props.subtitle === 'function' ? props.subtitle() : props.subtitle)

function handleClick(event: MouseEvent) {
  props.onClick?.(event)
}

function handleKeydown(event: KeyboardEvent) {
  // Keys pressed in controls placed in the header slots belong to those controls
  if (!props.onClick || event.target !== event.currentTarget) {
    return
  }

  if (event.key === 'Enter' || event.key === ' ') {
    const header = event.currentTarget as HTMLElement
    event.preventDefault()
    header.click()
  }
}

// Styles
const ui = computed(() => {
  const theme = collapseTheme({ open: props.isOpen })
  const own = props.ui

  return {
    header: theme.header({ class: own?.header }),
    icon: theme.icon({ class: own?.icon }),
    text: theme.text({ class: own?.text }),
    title: theme.title({ class: own?.title }),
    subtitle: theme.subtitle({ class: own?.subtitle }),
    right: theme.right({ class: own?.right }),
    expandIcon: theme.expandIcon({ class: own?.expandIcon }),
  }
})
</script>

<template>
  <!-- `collapse__header` is a hook (tests, consumers): it carries no style of its own -->
  <div
    data-slot="header"
    class="collapse__header"
    :class="ui.header"
    :data-state="isOpen ? 'open' : 'closed'"
    :role="onClick ? 'button' : undefined"
    :tabindex="onClick ? 0 : undefined"
    :aria-expanded="onClick ? (isOpen ? 'true' : 'false') : undefined"
    @click="handleClick"
    @keydown="handleKeydown"
  >
    <!-- Header left -->
    <slot name="left" />

    <!-- Header icon -->
    <slot name="icon">
      <div
        v-if="icon"
        data-slot="icon"
        :class="[ui.icon, icon]"
        aria-hidden="true"
      />
    </slot>

    <!-- Header title & subtitle -->
    <div
      data-slot="text"
      :class="ui.text"
    >
      <!-- Header title -->
      <slot name="title">
        <span
          data-slot="title"
          :class="ui.title"
        >
          {{ title }}
        </span>
      </slot>

      <!-- Header subtitle -->
      <slot name="subtitle">
        <span
          v-if="subtitle"
          data-slot="subtitle"
          :class="ui.subtitle"
        >
          {{ subtitle }}
        </span>
      </slot>
    </div>

    <slot name="append" />

    <!-- Header right -->
    <slot
      name="right"
      :loading
    >
      <div
        data-slot="right"
        :class="ui.right"
      >
        <!-- Loader -->
        <LoaderBlock
          v-if="loading"
          size="h-6 w-6"
        />

        <!-- Expand icon -->
        <slot name="expandIcon">
          <div
            v-if="!noExpandIcon"
            data-slot="expand-icon"
            :class="ui.expandIcon"
            aria-hidden="true"
          />
        </slot>
      </div>
    </slot>
  </div>
</template>
