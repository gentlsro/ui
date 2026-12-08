<script setup lang="ts" vapor>
import { ariaKeyshortcuts, formatShortcut } from '@ui-sdk/core'

// Types
import type { IKeyboardShortcutProps } from './types/keyboard-shortcut-props.type'

// Theme
import { keyboardShortcutTheme } from './keyboard-shortcut.theme'

const props = withDefaults(defineProps<IKeyboardShortcutProps>(), {
  ...getComponentProps('keyboardShortcut'),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('keyboardShortcut', props)
})

const { lastPointerDownType, uiState } = storeToRefs(useUIStore())

// (from the user agent, on the server too, so the hydrated keycaps match)
const { isApple } = useDevice()

const MODIFIERS = new Set(['Meta', 'Control', 'Alt', 'Shift'])

/**
 * The keycaps of a ui-sdk shortcut string; `ariaKeyshortcuts` names its keys
 * on this platform, `formatShortcut` gives the key's label (`↩`, `Esc`)
 */
const parsed = computed(() => {
  // (`ariaKeyshortcuts` throws on an empty key, like `'mod+'`)
  const tokens = props.shortcut?.split('+').map(token => token.trim()).filter(Boolean) ?? []

  if (!tokens.length) {
    return
  }

  const keys = ariaKeyshortcuts(tokens.join('+'), isApple).split('+')
  const key = keys.filter(name => !MODIFIERS.has(name)).at(-1)

  return {
    ctrl: keys.includes(isApple ? 'Meta' : 'Control'),
    alt: keys.includes('Alt'),
    shift: keys.includes('Shift'),

    // (`formatShortcut` wraps its text in a left-to-right isolate; a keycap is left to right already)
    key: key && formatShortcut(key, isApple).replace(/[⁦⁩]/g, ''),
  }
})

const withCtrl = computed(() => !!(props.withCtrl || parsed.value?.ctrl))
const withAlt = computed(() => !!(props.withAlt || parsed.value?.alt))
const withShift = computed(() => !!(props.withShift || parsed.value?.shift))
const char = computed(() => props.char || parsed.value?.key)

const hasPlus = computed(() => {
  return !props.noPlus && (withCtrl.value || withAlt.value || withShift.value) && !!(char.value || props.icon)
})

// Hints are for mouse users who turned them on in the UI state
const isVisible = computed(() => {
  const isEnabled = props.forceVisibility || uiState.value.general?.keyboardShortcuts

  return lastPointerDownType.value === 'mouse' && !!isEnabled
})

// Styles
const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = keyboardShortcutTheme()

  return {
    base: theme.base({ class: own?.base }),
    key: theme.key({ class: own?.key }),
    separator: theme.separator({ class: own?.separator }),
    icon: theme.icon({ class: own?.icon }),
  }
})
</script>

<template>
  <span
    v-if="isVisible"
    data-slot="keyboard-shortcut"
    :class="ui.base"
  >
    <kbd
      v-if="withCtrl"
      data-slot="key"
      data-key="ctrl"
      :title="isApple ? 'Command' : 'Ctrl'"
      :class="ui.key"
    >
      <span
        data-slot="icon"
        :class="[ui.icon, isApple ? 'i-ph:command' : 'i-fluent:control-button-20-regular']"
      />
    </kbd>

    <kbd
      v-if="withAlt"
      data-slot="key"
      data-key="alt"
      :title="isApple ? 'Option' : 'Alt'"
      :class="ui.key"
    >
      <span
        data-slot="icon"
        :class="[ui.icon, isApple ? 'i-ph:option' : 'i-tabler:alt']"
      />
    </kbd>

    <kbd
      v-if="withShift"
      data-slot="key"
      data-key="shift"
      title="Shift"
      :class="ui.key"
    >
      <span
        data-slot="icon"
        class="size-3 i-fluent:keyboard-shift-uppercase-16-filled"
        :class="ui.icon"
      />
    </kbd>

    <span
      v-if="hasPlus"
      data-slot="separator"
      aria-hidden="true"
      :class="ui.separator"
    >+</span>

    <kbd
      v-if="char || icon"
      data-slot="key"
      :class="ui.key"
    >
      <span
        v-if="icon"
        data-slot="icon"
        aria-hidden="true"
        :class="[ui.icon, icon]"
      />
      {{ char }}
    </kbd>
  </span>
</template>
