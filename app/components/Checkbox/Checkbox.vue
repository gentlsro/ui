<script setup lang="ts" vapor>
// Types
import type { ICheckboxProps } from './types/checkbox-props.type'

// Theme
import { colorStyle, colorVariant } from '../../theme/control'
import { checkboxTheme } from './checkbox.theme'

const props = withDefaults(defineProps<ICheckboxProps>(), {
  ...getComponentProps('checkbox'),
})

defineExpose({
  focus: () => rootEl.value?.focus(),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('checkbox', props)
})

// Layout
const model = defineModel()
const rootEl = useTemplateRef<HTMLElement>('rootEl')

const label = computed(() => {
  if (typeof props.label === 'function') {
    return props.label()
  }

  return props.label
})

const isChecked = computed(() => {
  // When custom function is provided, use it
  if (props.comparatorFn) {
    return props.comparatorFn(model.value, props.checkValue)
  }

  // When using array, we check if the value is inside the array
  if (Array.isArray(model.value)) {
    return model.value.includes(props.checkValue)
  }

  // Otherwise, we just compare the values
  return model.value === props.checkValue
})

const isIndeterminate = computed(() => {
  // When custom function is provided, use it
  if (props.comparatorFn) {
    return props.comparatorFn(model.value, props.indeterminateValue)
  }

  // Otherwise, we just compare the values
  return model.value === props.indeterminateValue
})

const state = computed(() => {
  if (isChecked.value) {
    return 'checked'
  }

  return isIndeterminate.value ? 'indeterminate' : 'unchecked'
})

const isEditable = computed(() => !props.readonly && !props.disabled)

function handleStateChange() {
  if (!isEditable.value) {
    return
  }

  // When using array, we need to toggle the value inside the array
  if (Array.isArray(model.value)) {
    const index = model.value.indexOf(props.checkValue)

    if (index === -1) {
      model.value = [...model.value, props.checkValue]
    } else {
      model.value = model.value.filter(value => value !== props.checkValue)
    }
  }

  // Otherwise, we just set the value
  else {
    if (isChecked.value) {
      model.value = props.uncheckValue
    } else if (isIndeterminate.value) {
      model.value = props.checkValue
    } else {
      model.value = props.indeterminate ? props.indeterminateValue : props.checkValue
    }
  }
}

function handleKey(ev: KeyboardEvent) {
  if (!isEditable.value) {
    return
  }

  if (ev.key === ' ') {
    ev.preventDefault?.()
    ev.stopPropagation?.()

    handleStateChange()
  }

  props.inputProps?.onKeydown?.(ev)
}

// Styles
const theme = computed(() => {
  return checkboxTheme({
    size: props.size,
    color: colorVariant(props.color),
    filled: state.value !== 'unchecked',
    hover: !props.noHoverEffect && isEditable.value,
    disabled: props.disabled,
    readonly: props.readonly,
  })
})

const ui = computed(() => {
  const own = mergedProps.value?.ui

  return {
    base: theme.value.base({ class: own?.base }),
    box: theme.value.box({ class: own?.box }),
    input: theme.value.input({ class: own?.input }),
    check: theme.value.check({ class: own?.check }),
    dash: theme.value.dash({ class: own?.dash }),
    label: theme.value.label({ class: [own?.label, props.labelClass] }),
  }
})
</script>

<template>
  <div
    ref="rootEl"
    role="checkbox"
    :aria-checked="isIndeterminate ? 'mixed' : isChecked"
    :aria-disabled="disabled || undefined"
    :aria-readonly="readonly || undefined"
    :tabindex="disabled ? -1 : 0"
    data-slot="checkbox"
    :data-state="state"
    :data-disabled="disabled || undefined"
    :data-readonly="readonly || undefined"
    :class="ui.base"
    :style="colorStyle(color)"
    @keydown="handleKey"
    @click.stop.prevent="handleStateChange"
  >
    <!-- Carries the value for native forms; the root is the control people and assistive tech use -->
    <input
      type="checkbox"
      tabindex="-1"
      data-slot="input"
      :class="ui.input"
      :name="name"
      .checked="isChecked"
      .indeterminate="isIndeterminate"
      :disabled="disabled"
    >

    <span
      data-slot="box"
      :class="ui.box"
    >
      <svg
        v-if="state === 'checked'"
        data-slot="check"
        :class="ui.check"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M4.1 12.7L9 17.6 20.3 6.3" />
      </svg>

      <span
        v-else-if="state === 'indeterminate'"
        data-slot="dash"
        :class="ui.dash"
      />
    </span>

    <slot>
      <span
        v-if="label"
        data-slot="label"
        :class="ui.label"
      >
        {{ label }}
      </span>
    </slot>

    <slot name="append" />
  </div>
</template>
