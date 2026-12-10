<script setup lang="ts" vapor>
// Types
import type { IChipProps } from './types/chip-props.type'

// Functions
// Explicit: Vapor templates do not see Nuxt auto-imports
import { isNil } from '#layers/utilities/shared/utils/object-path'

// Directives
import { vRippleVapor as vRipple } from '../../directives/ripple.directive'

// Components
import IconRenderer from '../Icon/IconRenderer.vue'

// Theme
import { chipTheme } from './chip.theme'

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

// The remove action names the icon-only button. A configured label or tooltip
// names it the way Btn would, because a bound `aria-label` replaces Btn's own name.
const removeBtnLabel = computed(() => {
  const { label, tooltip } = mergedProps.value.removeBtn ?? {}
  const resolvedLabel = typeof label === 'function' ? label() : label

  return String(resolvedLabel || tooltip?.label || $t('general.remove'))
})

// Styles
const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = chipTheme({
    removable: !!props.hasRemove,
    interactive: !props.disabled && (!!props.to || !!props.ripple),
    disabled: !!props.disabled,
    copyable: !!props.hasCopy,
    center: !!props.center,
  })

  return {
    base: theme.base({ class: own?.base }),
    icon: theme.icon({ class: own?.icon }),
    label: theme.label({ class: own?.label }),
  }
})

const resolvedIcon = computed(() => {
  return resolveIconValue(props.icon)
})

// (the label tooltip opens from the chip itself)
const chipEl = useTemplateRef<HTMLElement>('chipEl')
</script>

<template>
  <div
    ref="chipEl"
    v-ripple="!to && !disabled && ripple"
    data-slot="chip"
    :data-removable="hasRemove || undefined"
    :data-disabled="disabled || undefined"
    :aria-disabled="disabled || undefined"
    :class="ui.base"
  >
    <IconRenderer
      v-if="resolvedIcon.name"
      :name="resolvedIcon.name"
      data-slot="icon"
      :class="[resolvedIcon.classes, ui.icon]"
    />

    <div
      v-else-if="icon"
      data-slot="icon"
      :class="[resolvedIcon.classes, ui.icon]"
    />

    <CopyBtn
      v-if="hasCopy"
      :model-value="label"
      :disabled
      size="auto"
      class="mx-1 size-4 text-muted"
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
        data-slot="label"
        class="link"
        :class="ui.label"
        data-onboarding="chip-label"
      >
        {{ label }}
      </UILink>

      <span
        v-else
        data-slot="label"
        :class="ui.label"
        data-onboarding="chip-label"
      >
        {{ label }}
      </span>
    </slot>

    <!-- Tooltip: consumer #tooltip content replaces the label bubble -->
    <Tooltip
      v-if="$slots.tooltip"
      :reference-target="chipEl"
      :offset="8"
      v-bind="mergedProps.tooltip?.props"
    >
      <slot name="tooltip" />
    </Tooltip>

    <Tooltip
      v-else-if="tooltip"
      :reference-target="chipEl"
      :offset="8"
      :content="{ title: tooltip?.label }"
      v-bind="mergedProps.tooltip?.props"
    />

    <!-- Remove btn: a configured aria-label still wins over the default name -->
    <Btn
      v-if="hasRemove"
      :aria-label="removeBtnLabel"
      v-bind="mergedProps.removeBtn"
      :disabled="disabled || mergedProps.removeBtn?.disabled"
      tabindex="-1"
      @click.stop.prevent="!disabled && $emit('remove')"
      @mousedown.stop.prevent
    />
  </div>
</template>
