<script setup lang="ts" vapor>
import { isNil } from 'lodash-es'

// Types
import type { IChipProps } from './types/chip-props.type'

// Directives
import { vRippleVapor as vRipple } from '../../directives/ripple.directive'

// Components
import IconRenderer from '../Icon/IconRenderer.vue'

// Constants
import { CHIP_DEFAULT_PROPS } from './constants/chip-default-props.constant'

const props = withDefaults(defineProps<IChipProps>(), {
  prefetch: undefined,
  ...getComponentProps('chip'),
})

defineEmits<{
  (e: 'remove'): void
}>()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('chip', props)
})

// Layout
const label = computed(() => {
  if (typeof props.label === 'function') {
    return props.label()
  }

  return props.label
})

const classes = computed(() => {
  return [
    props.hasRemove ? 'p-r-1' : 'p-r-2',
    {
      'cursor-pointer': !!props.to || !!props.ripple,
      '!overflow-visible': props.hasCopy,
      'justify-center': props.center,
    },
  ]
})

// The remove action names the icon-only button. A configured label or tooltip
// names it the way Btn would, because a bound `aria-label` replaces Btn's own name.
const removeBtnLabel = computed(() => {
  const { label, tooltip } = mergedProps.value.removeBtn ?? {}
  const resolvedLabel = typeof label === 'function' ? label() : label

  return String(resolvedLabel || tooltip?.label || $t('general.remove'))
})

// Styles - container
const containerClass = computed(() => {
  return mergedProps.value?.ui?.containerClass?.({
    defaults: CHIP_DEFAULT_PROPS.ui.containerClass(),
  })
})

const containerStyle = computed(() => {
  return mergedProps.value?.ui?.containerStyle?.()
})

// Styles - label
const labelClass = computed(() => {
  return mergedProps.value?.ui?.labelClass?.({
    defaults: CHIP_DEFAULT_PROPS.ui.labelClass(),
  })
})

const labelStyle = computed(() => {
  return mergedProps.value?.ui?.labelStyle?.()
})

const resolvedIcon = computed(() => {
  return resolveIconValue(props.icon)
})
</script>

<template>
  <div
    v-ripple="!to && ripple"
    class="chip group/chip"
    :class="[classes, containerClass]"
    :style="containerStyle"
  >
    <IconRenderer
      v-if="resolvedIcon.name"
      :name="resolvedIcon.name"
      :class="resolvedIcon.classes"
    />

    <div
      v-else-if="icon"
      :class="resolvedIcon.classes"
    />

    <CopyBtn
      v-if="hasCopy"
      :model-value="label"
      size="auto"
      color="ca"
      h="4"
      w="4"
      m="x-1"
      position="bottom"
    />

    <slot v-if="!isNil(label) || $slots.default">
      <UILink
        v-if="to"
        :navigate-to-options="navigateToOptions"
        :disabled
        :external
        :download
        :replace
        :exact
        :target
        :rel
        :prefetch
        :no-prefetch
        :prefetch-on
        :to
        class="link"
        :class="labelClass"
        :style="labelStyle"
        data-onboarding="chip-label"
      >
        {{ label }}
      </UILink>

      <span
        v-else
        :class="labelClass"
        :style="labelStyle"
        data-onboarding="chip-label"
      >
        {{ label }}
      </span>
    </slot>

    <!-- Tooltip: consumer #tooltip content replaces the label bubble -->
    <Tooltip
      v-if="$slots.tooltip"
      :offset="8"
      v-bind="mergedProps.tooltip?.props"
    >
      <slot name="tooltip" />
    </Tooltip>

    <Tooltip
      v-else-if="tooltip"
      :offset="8"
      :content="{ title: tooltip?.label }"
      v-bind="mergedProps.tooltip?.props"
    />

    <!-- Remove btn: a configured aria-label still wins over the default name -->
    <Btn
      v-if="hasRemove"
      :aria-label="removeBtnLabel"
      v-bind="mergedProps.removeBtn"
      tabindex="-1"
      @click.stop.prevent="$emit('remove')"
      @mousedown.stop.prevent
    />
  </div>
</template>
