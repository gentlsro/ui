<script setup lang="ts" vapor>
// Types
import type { ICollapseProps } from './types/collapse-props.type'

// Theme
import { collapseTheme } from './collapse.theme'

const props = withDefaults(defineProps<ICollapseProps>(), {
  ...getComponentProps('collapse'),
})

defineEmits<{
  (e: 'before-show'): void
  (e: 'before-hide'): void
  (e: 'show'): void
  (e: 'hide'): void
}>()

defineSlots<{
  header?: (props: { isOpen: boolean, onClick: () => void, ui: ICollapseProps['ui'] }) => any
  content?: (props: { isOpen: boolean, ui: ICollapseProps['ui'] }) => any
  default?: () => any
}>()

const mergedProps = computed(() => {
  return getComponentMergedProps('collapse', props)
})

// Layout
const isOpen = defineModel<boolean>({ default: false })
const contentId = useId()
let openingRequest = 0
let disposed = false
onScopeDispose(() => {
  disposed = true
  openingRequest++
})

async function handleToggle() {
  const request = ++openingRequest
  // Closing
  if (isOpen.value) {
    isOpen.value = false

    return
  }

  // Opening
  const shouldOpen = await props.beforeShowFnc?.() ?? true

  if (shouldOpen && !disposed && request === openingRequest) {
    isOpen.value = true
  }
}

// Styles
const baseClass = computed(() => collapseTheme().base({ class: mergedProps.value.ui?.base }))
</script>

<template>
  <div
    data-slot="collapse"
    :data-state="isOpen ? 'open' : 'closed'"
    :class="baseClass"
    :style="{
      '--transitionTimingFunction': 'cubic-bezier(0.4, 0, 0.2, 1)',
      '--transitionDuration': '200ms',
    }"
  >
    <!-- Header -->
    <slot
      name="header"
      :is-open
      :ui="mergedProps.ui"
      :on-click="handleToggle"
    >
      <CollapseHeader
        v-if="title"
        :is-open
        :icon
        :loading
        :subtitle
        :title
        :no-expand-icon
        :ui="mergedProps.ui"
        :aria-controls="$slots.content ? undefined : contentId"
        @click="handleToggle"
      />
    </slot>

    <slot
      name="content"
      :ui="mergedProps.ui"
      :is-open
    >
      <CollapseContent
        :content-id
        :is-open
        :floating
        :no-transition
        :content-height
        :max-content-height
        :auto-adjust-height
        :no-height-calculation
        :ui="mergedProps.ui"
        @before-hide="$emit('before-hide')"
        @hide="$emit('hide')"
        @before-show="$emit('before-show')"
        @show="$emit('show')"
        @reveal="isOpen = true"
      >
        <slot />
      </CollapseContent>
    </slot>
  </div>
</template>
