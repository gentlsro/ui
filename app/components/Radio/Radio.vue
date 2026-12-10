<script setup lang="ts" vapor>
// Types
import type { IRadioProps } from './types/radio-props.type'

// Provide
import { radioGroupKey } from './provide/radio-group.provide'

// Theme
import { colorStyle, colorVariant } from '../../theme/control'
import { radioTheme } from './radio.theme'

// Functions
import { rovingTarget } from '../../functions/roving-target'

const props = withDefaults(defineProps<IRadioProps>(), {
  ...getComponentProps('radio'),
})

const emits = defineEmits<{
  (e: 'update:model-value', value: any): void
}>()

defineExpose({
  focus: () => rootEl.value?.focus(),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('radio', props)
})

// Group: inside a RadioGroup, its value, name, size, colour and disabled state apply
const group = inject(radioGroupKey, null)

onScopeDispose(group?.register({ val: () => props.val, disabled: () => !!props.disabled }) ?? (() => {}))

// Layout
const rootEl = useTemplateRef<HTMLElement>('rootEl')
const isDisabled = computed(() => !!props.disabled || !!group?.disabled.value)
const name = computed(() => props.name ?? group?.name.value)
const size = computed(() => group?.size.value ?? props.size)
const color = computed(() => group?.color.value ?? props.color)

const isChecked = computed(() => {
  const model = group ? group.model.value : props.modelValue
  const comparatorFn = props.comparatorFn ?? group?.comparatorFn.value

  return comparatorFn?.(model, props.val) ?? model === props.val
})

// In a group only one radio takes Tab focus (the arrow keys move between them); a radio on its own always does
const tabindex = computed(() => {
  if (isDisabled.value) {
    return -1
  }

  if (!group) {
    return 0
  }

  const comparatorFn = props.comparatorFn ?? group.comparatorFn.value
  const isTabStop = comparatorFn?.(group.tabStop.value, props.val) ?? group.tabStop.value === props.val

  return isTabStop ? 0 : -1
})

function select() {
  group?.select(props.val)
  emits('update:model-value', props.val)
}

function handleCheck(ev: Event) {
  // Also when disabled: a click on the hidden input would check it natively
  ev.preventDefault()

  if (!isDisabled.value) {
    ev.stopPropagation()
    select()
  }
}

function handleKeydown(ev: KeyboardEvent) {
  if (ev.key === 'Enter' || ev.key === ' ') {
    handleCheck(ev)
  } else {
    handleArrow(ev)
  }
}

/**
 * The arrow keys move to the next or previous enabled radio of the group and select it, as native radios do: the
 * radios of the RadioGroup, otherwise those of the same `name` in the form (or the page). Home and End go to the
 * first and the last
 */
function handleArrow(ev: KeyboardEvent) {
  const el = rootEl.value

  if (!el || isDisabled.value) {
    return
  }

  const scope = el.closest('[role="radiogroup"]') ?? (name.value && (el.closest('form') ?? document))

  if (!scope) {
    return
  }

  const byName = el.closest('[role="radiogroup"]') || !name.value ? '' : `[data-name="${CSS.escape(name.value)}"]`
  const radios = [...scope.querySelectorAll<HTMLElement>(`[data-slot="radio"]${byName}:not([data-disabled])`)]
  const next = rovingTarget(radios, radios.indexOf(el), ev, { el })

  if (!next) {
    return
  }

  ev.preventDefault()
  ev.stopPropagation()

  if (next !== el) {
    next.focus()
    next.click()
  }
}

// Styles
const theme = computed(() => {
  return radioTheme({
    size: size.value,
    color: colorVariant(color.value),
    checked: isChecked.value,
    hover: !props.noHoverEffect && !isDisabled.value,
    disabled: isDisabled.value,
  })
})

const ui = computed(() => {
  const own = mergedProps.value?.ui

  return {
    base: theme.value.base({ class: own?.base }),
    input: theme.value.input({ class: own?.input }),
    control: theme.value.control({ class: own?.control }),
    ring: theme.value.ring({ class: own?.ring }),
    dot: theme.value.dot({ class: own?.dot }),
    label: theme.value.label({ class: own?.label }),
    hover: theme.value.hover({ class: own?.hover }),
  }
})
</script>

<template>
  <!-- A div, as Checkbox's root: WebKit hands a focused <label> on to its (hidden) input, so focus() and the arrow keys
       would leave the radio unfocused -->
  <div
    ref="rootEl"
    role="radio"
    :aria-checked="isChecked"
    :aria-disabled="isDisabled || undefined"
    :tabindex
    data-slot="radio"
    :data-state="isChecked ? 'checked' : 'unchecked'"
    :data-name="name"
    :data-disabled="isDisabled || undefined"
    :class="ui.base"
    :style="colorStyle(color)"
    @keydown="handleKeydown"
    @click="handleCheck"
  >
    <!-- Carries the value for native forms; the root is the control people and assistive tech use -->
    <input
      type="radio"
      tabindex="-1"
      data-slot="input"
      :class="ui.input"
      :name
      :checked="isChecked"
      :disabled="isDisabled"
    >

    <svg
      data-slot="control"
      :class="ui.control"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        :class="ui.ring"
        d="M12,22a10,10 0 0 1 -10,-10a10,10 0 0 1 10,-10a10,10 0 0 1 10,10a10,10 0 0 1 -10,10m0,-22a12,12 0 0 0 -12,12a12,12 0 0 0 12,12a12,12 0 0 0 12,-12a12,12 0 0 0 -12,-12"
      />
      <path
        :class="ui.dot"
        d="M12,6a6,6 0 0 0 -6,6a6,6 0 0 0 6,6a6,6 0 0 0 6,-6a6,6 0 0 0 -6,-6"
      />
    </svg>

    <slot>
      <span
        v-if="label"
        data-slot="label"
        :class="ui.label"
      >
        {{ label }}
      </span>
    </slot>

    <span
      v-if="!noHoverEffect && !isDisabled"
      data-slot="hover"
      :class="ui.hover"
      aria-hidden="true"
    />
  </div>
</template>
