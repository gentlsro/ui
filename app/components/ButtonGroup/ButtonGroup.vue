<script setup lang="ts" vapor>
// Types
import type { IButtonGroupProps } from './types/button-group-props.type'

// Theme
import { cn } from '../../theme/tv'
import { buttonGroupTheme } from './button-group.theme'

const props = withDefaults(defineProps<IButtonGroupProps>(), {
  ...getComponentProps('buttonGroup'),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('buttonGroup', props)
})

// Layout
const model = defineModel<IButtonGroupProps['modelValue']>()
const rootEl = useTemplateRef<HTMLElement>('rootEl')

const isSegmented = computed(() => props.variant === 'segmented')

// The segmented buttons size and style themselves: the button's own size, case and hover overlay stay out
const segmentedBtnProps = {
  size: 'auto',
  noUppercase: true,
  noBold: true,
  noDim: true,
  noHoverEffect: true,
  ripple: false,
} as const

type IButton = IButtonGroupProps['buttons'][number]

function isDisabled(btn: IButton) {
  return !!(props.disabled || btn.disabled)
}

function select(value: unknown) {
  if (props.disabled || (isSegmented.value && value === model.value)) {
    return
  }

  model.value = value as IButtonGroupProps['modelValue']
}

// A radio group is one tab stop: the checked option, or the first enabled one when none is
const tabStop = computed(() => {
  const enabled = props.buttons.filter((btn: IButton) => !isDisabled(btn))

  return enabled.find((btn: IButton) => btn.value === model.value)?.value ?? enabled[0]?.value
})

// Arrow keys move the choice and the focus to the next enabled option, wrapping around
function handleKeydown(ev: KeyboardEvent) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key]

  if (!isSegmented.value || !step) {
    return
  }

  const enabled = props.buttons.filter((btn: IButton) => !isDisabled(btn))
  const current = enabled.findIndex((btn: IButton) => btn.value === model.value)
  const next = enabled[(current + step + enabled.length) % enabled.length]

  if (!next) {
    return
  }

  ev.preventDefault()
  select(next.value)

  const index = props.buttons.indexOf(next)

  rootEl.value?.querySelectorAll<HTMLElement>('[data-slot="button"]')[index]?.focus()
}

// Styles
const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = buttonGroupTheme({ variant: props.variant })
  const button = theme.button({ class: own?.button })

  return {
    base: theme.base({ class: own?.base }),
    button,
    active: cn(button, theme.active({ class: own?.active })),
  }
})
</script>

<template>
  <div
    ref="rootEl"
    :role="isSegmented ? 'radiogroup' : 'group'"
    data-slot="button-group"
    :data-variant="variant"
    :data-disabled="disabled || undefined"
    :class="ui.base"
    @keydown="handleKeydown"
  >
    <Btn
      v-for="(btn, idx) in buttons"
      :key="idx"
      v-bind="isSegmented ? { ...segmentedBtnProps, ...btn } : btn"
      :disabled="isDisabled(btn)"
      disable-style="flat"
      :role="isSegmented ? 'radio' : undefined"
      :aria-checked="isSegmented ? model === btn.value : undefined"
      :aria-pressed="isSegmented ? undefined : model === btn.value"
      :tabindex="isSegmented ? (btn.value === tabStop ? 0 : -1) : undefined"
      data-slot="button"
      :data-state="model === btn.value ? 'on' : 'off'"
      :class="model === btn.value ? ui.active : ui.button"
      @click="select(btn.value)"
    >
      <template #default>
        <slot :name="btn.value" />
      </template>
    </Btn>
  </div>
</template>
