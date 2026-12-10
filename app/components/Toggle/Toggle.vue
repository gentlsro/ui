<script setup lang="ts" vapor>
// Types
import type { IToggleProps } from './types/toggle-props.type'

// Theme
import { toggleTheme } from './toggle.theme'

const props = withDefaults(defineProps<IToggleProps>(), {
  ...getComponentProps('toggle'),
})

defineExpose({
  focus: () => containerEl.value?.focus(),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('toggle', props)
})

// State
const originalModel = defineModel<any>()

const model = computed({
  get() {
    // If string-like values are allowed, we need to check them against stringified values
    if (props.allowString) {
      const val = String(originalModel.value)

      const checkValueString = props.checkValue?.toString()
      const uncheckValueString = props.uncheckValue?.toString()

      if (val === checkValueString) {
        return 'checked'
      } else if (val === uncheckValueString) {
        return 'unchecked'
      }

      return 'indeterminate'
    }

    const isChecked = originalModel.value === props.checkValue
    const isUnchecked = originalModel.value === props.uncheckValue

    if (isChecked) {
      return 'checked'
    } else if (isUnchecked) {
      return 'unchecked'
    } else {
      return 'indeterminate'
    }
  },
  set(val) {
    if (val === 'checked') {
      originalModel.value = props.checkValue
    } else if (val === 'unchecked') {
      originalModel.value = props.uncheckValue
    } else {
      originalModel.value = props.indeterminateValue
    }
  },
})

function handleStateChange() {
  if (props.readonly || props.disabled) {
    return
  }

  switch (model.value) {
    case 'checked':
      model.value = 'unchecked'
      break

    case 'unchecked':
      model.value = props.allowIndeterminate ? 'indeterminate' : 'checked'
      break

    case 'indeterminate':
      model.value = 'checked'
      break
  }
}

// Layout
const containerEl = useTemplateRef<HTMLElement>('containerEl')

const label = computed(() => {
  if (typeof props.label === 'function') {
    return props.label({ state: model.value })
  }

  return props.label
})

const isEditable = computed(() => !props.readonly && !props.disabled)

// Keyboard: Space and Enter flip it (Enter too, as before: a switch is often used like a button)
function handleKeyDown(e: KeyboardEvent) {
  if (!isEditable.value) {
    return
  }

  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault?.()
    e.stopPropagation?.()

    handleStateChange()
  }
}

// Styles
const theme = computed(() => {
  return toggleTheme({
    size: props.size,
    contained: !!props.contained,
    state: model.value,
    hover: !props.noHoverEffect && isEditable.value,
    readonly: !!props.readonly,
    disabled: !!props.disabled,
  })
})

const ui = computed(() => {
  const own = mergedProps.value?.ui

  return {
    base: theme.value.base({ class: own?.base }),
    track: theme.value.track({ class: own?.track }),
    bullet: theme.value.bullet({ class: own?.bullet }),
    icon: theme.value.icon({ class: own?.icon }),
    label: theme.value.label({ class: own?.label }),
    hover: theme.value.hover({ class: own?.hover }),
  }
})
</script>

<template>
  <!-- A switch, or a checkbox while it can be (or is) indeterminate: a switch has no mixed state -->
  <div
    ref="containerEl"
    :role="allowIndeterminate || model === 'indeterminate' ? 'checkbox' : 'switch'"
    :tabindex="disabled ? -1 : 0"
    :aria-checked="model === 'indeterminate' ? 'mixed' : model === 'checked'"
    :aria-readonly="readonly || undefined"
    :aria-disabled="disabled || undefined"
    data-slot="toggle"
    :data-state="model"
    :data-size="size"
    :data-disabled="disabled || undefined"
    :data-readonly="readonly || undefined"
    :class="ui.base"
    @keydown="handleKeyDown"
    @click.stop.prevent="handleStateChange"
  >
    <slot
      name="prepend"
      :label-class="ui.label"
    />

    <div
      data-slot="track"
      :class="ui.track"
    >
      <div
        data-slot="bullet"
        :class="ui.bullet"
      >
        <slot name="bullet">
          <div
            v-if="ui.icon"
            data-slot="icon"
            :class="ui.icon"
          />
        </slot>
      </div>
    </div>

    <slot v-if="label ?? $slots.default">
      <span
        data-slot="label"
        :class="ui.label"
      >
        {{ label }}
      </span>
    </slot>

    <slot name="append" />

    <span
      v-if="!noHoverEffect && isEditable"
      data-slot="hover"
      :class="ui.hover"
      aria-hidden="true"
    />
  </div>
</template>
