<script setup lang="ts" vapor>
// Types
import type { IInputLabelProps } from './types/input-label-props.type'
import type { ITooltipProps } from '../Tooltip/types/tooltip-props.type'

// Theme
import { inputLabelTheme } from './input-label.theme'

// Constants
import { $bp } from '../../constants/breakpoints'

const props = withDefaults(defineProps<IInputLabelProps & {
  /**
   * The field has errors: the label takes the error colour while the field has focus
   */
  invalid?: boolean
}>(), {
  ...getComponentProps('inputLabel'),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('inputLabel', props)
})

// Layout
const isMounted = ref(false)

const label = computed(() => {
  if (typeof props.label === 'function') {
    return props.label()
  }

  return props.label
})

const isInline = computed(() => props.layout === 'inline')
const isFloating = computed(() => !isInline.value && !!(props.stackLabel || props.placeholder || props.hasContent))
const isStacked = computed(() => !isInline.value && !!props.stackLabel)

// Label hint
const isLabelHintTooltipOpen = shallowRef(false)
const labelHintTooltipId = useId()
const labelHintEl = useTemplateRef<HTMLElement>('labelHintEl')
const isMobileLabelHint = $bp.smaller('md')
const hasLabelHint = computed(() => !!mergedProps.value.labelHint?.label)

const labelHintTooltipProps = computed<ITooltipProps>(() => ({
  placement: isMobileLabelHint.value ? 'bottom-end' : 'right',
  ...mergedProps.value.labelHint?.props,
  // Show label without delay when manual is true
  ...(mergedProps.value.labelHint?.props?.manual && { delay: [0, 0] as [number, number] }),
  manual: false,
}))

// Styles
const theme = computed(() => {
  return inputLabelTheme({
    layout: props.layout,
    size: props.size,
    floating: isFloating.value,
    focusable: !!props.focusInputOnLabelClick,
    required: !!props.required,
    invalid: !!props.invalid,
    hasHint: hasLabelHint.value,
    mobileHint: hasLabelHint.value && isMobileLabelHint.value,
  })
})

const ui = computed(() => {
  const own = mergedProps.value.ui

  return {
    base: theme.value.base({ class: own?.base }),
    content: theme.value.content({ class: own?.content }),
    text: theme.value.text({ class: own?.text }),
    hint: theme.value.hint({ class: own?.hint }),
    hintIcon: theme.value.hintIcon({ class: [own?.hintIcon, mergedProps.value.labelHint?.icon] }),
  }
})

onMounted(() => {
  nextTick(() => {
    isMounted.value = true
  })
})
</script>

<template>
  <label
    :for="id"
    data-slot="label"
    :data-layout="layout"
    :data-floating="isFloating || undefined"
    :data-stacked="isStacked || undefined"
    :data-mounted="isMounted || undefined"
    :data-required="required || undefined"
    :data-invalid="invalid || undefined"
    class="label"
    :class="ui.base"
    :style="{ '--label-width': labelInlineWidth }"
  >
    <span
      data-slot="content"
      :class="ui.content"
    >
      <span
        data-slot="text"
        :class="ui.text"
      >
        {{ label }}
      </span>

      <!-- Label hint -->
      <span
        v-if="hasLabelHint"
        ref="labelHintEl"
        data-slot="hint"
        :class="ui.hint"
        role="button"
        tabindex="0"
        :aria-label="mergedProps.labelHint?.label"
        :aria-describedby="isLabelHintTooltipOpen ? labelHintTooltipId : undefined"
        @click.stop.prevent
        @keydown.enter.space.stop.prevent
      >
        <span
          data-slot="hint-icon"
          :class="ui.hintIcon"
          aria-hidden="true"
        />

        <Tooltip
          :id="labelHintTooltipId"
          v-model="isLabelHintTooltipOpen"
          :reference-target="labelHintEl"
          :offset="8"
          :content="{ title: mergedProps.labelHint?.label }"
          v-bind="labelHintTooltipProps"
        />
      </span>
    </span>

    <slot />
  </label>
</template>

<style scoped>
/* Animated once mounted, so the first render doesn't slide into place. The left offset (a prepend's width) takes
   the duration the field gives it: none while it measures the prepend. (The translate utilities set `translate`, not
   `transform`: without it the label jumps up, then slides sideways) */
.label[data-mounted] {
  transition:
    translate 0.15s cubic-bezier(0.4, 0, 0.2, 1),
    transform 0.15s cubic-bezier(0.4, 0, 0.2, 1),
    padding 0.15s cubic-bezier(0.4, 0, 0.2, 1),
    font-size 0.15s cubic-bezier(0.4, 0, 0.2, 1),
    left var(--labelLeftTransitionDuration, 0.15s) cubic-bezier(0.4, 0, 0.2, 1),
    color 0.15s linear;
}

/* A stacked label never floats in or out, so only its colour animates: its position (from the measured prepend) must
   not slide into place when the prepend is laid out late */
.label[data-mounted][data-stacked] {
  transition: color 0.15s linear;
}
</style>
