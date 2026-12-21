<script setup lang="ts" generic="T extends CustomPresets = Record<string, never>">
// Types
import type { CSSProperties } from 'vue'
import type { CustomPresets, IBtnProps } from './types/btn-props.type'

// Theme
import type { IBtnUi } from './btn.theme'
import { btnPartDefaults, resolveBtnTheme } from './constants/btn-default-props.constant'
import { normalizeClass } from 'vue'
import { cn } from '../../theme/tv'

import IconRenderer from '../Icon/IconRenderer.vue'
import { useUILink } from '../Link/composables/useUILink'

const props = withDefaults(defineProps<IBtnProps<T>>(), {
  prefetch: undefined,
  ...getComponentProps('button'),
})
const emits = defineEmits<{ click: [event: MouseEvent] }>()

const mergedProps = computed(() => {
  return getComponentMergedProps('button', props)
})

// Layout
const slots = useSlots()

// Both explicit roots bind the same template ref, so `element` is the actual DOM node in either mode.
const element = useTemplateRef<HTMLButtonElement | HTMLAnchorElement>('element')

// Navigation belongs to the root; the content and styling are shared by both modes.
const isLink = computed(() => !!props.to && !props.disabled)
const link = useUILink(props, element)

const rootProps = computed(() => {
  // A loading button stays focusable, so it is busy rather than disabled
  const busy = props.loading ? { 'aria-busy': true } : {}

  if (!isLink.value) {
    return { type: props.type, disabled: props.disabled, ...busy }
  }

  return {
    ...link.attrs.value,
    ...busy,
    target: props.external || props.download ? link.attrs.value.target ?? '_blank' : link.attrs.value.target,
    rel: props.external || props.download ? link.attrs.value.rel ?? 'noopener noreferrer' : link.attrs.value.rel,
    class: [link.attrs.value.class, {
      'no-active': props.noActiveLink,
      'no-underline': props.noUnderline,
    }],
  }
})

function handleRootClick(ev: MouseEvent) {
  // The label stays visible while the icon spins. Block pointer, keyboard and implicit submit on the root.
  if (props.loading) {
    ev.preventDefault()
    ev.stopPropagation()

    return
  }

  emits('click', ev)
  if (isLink.value) {
    void link.navigate(ev)
  }
}

const label = computed(() => {
  if (typeof props.label === 'function') {
    return props.label()
  }

  return props.label
})

const preset = computed(() => {
  const presets = mergedProps.value.presets ?? {}

  return presets[props.preset as keyof typeof presets] ?? null
})

// A single-line label is trimmed to its capitals so it centres on its letters in any font. A wrapping (`noTruncate`),
// stacked or `auto`-sized label is not: its height would shrink (an `auto` button has no minimum height). Either clips only
// sideways, so descenders under a tight line height stay visible
const labelOverflowClass = computed(() => {
  if (props.noTruncate) {
    return 'overflow-hidden'
  }

  return props.stacked || props.size === 'auto' ? 'overflow-x-clip text-ellipsis whitespace-nowrap' : 'text-trim-ellipsis'
})

// Styled below, a container query per size
const labelBreakpointClass = computed(() => {
  const hasLabel = label.value || slots.label

  return hasLabel && props.labelBreakpoint
    ? `label-breakpoint--${props.labelBreakpoint}`
    : undefined
})

// Marker classes kept for selectors outside (`.btn.has-label`); the state is in the `data-*` attributes
const classes = computed(() => {
  return [
    labelBreakpointClass.value,
    { 'has-label': label.value || slots.label },
  ]
})

defineExpose({
  element,
  focus: (options?: FocusOptions) => element.value?.focus(options),
  getElement: () => element.value,
})

// The focus helper and, without an icon, the loading cover inherit the
// button's outer border radius, so they must cover the border box too;
// `inset-0` would place them inside the border where that radius is too large,
// leaving the border visible around them with gaps in the corners. CSS cannot
// read the border width (it often comes from consumer classes), so measure it
// after mount and whenever loading starts.
const borderBoxInset = ref<CSSProperties>()

function syncBorderBoxInset() {
  const el = element.value

  if (!el) {
    return
  }

  const style = getComputedStyle(el)

  borderBoxInset.value = {
    top: `-${style.borderTopWidth}`,
    right: `-${style.borderRightWidth}`,
    bottom: `-${style.borderBottomWidth}`,
    left: `-${style.borderLeftWidth}`,
  }
}

onMounted(() => {
  if (!props.noHoverEffect || props.loading) {
    nextTick(syncBorderBoxInset)
  }
})

watch(() => props.loading, isLoading => {
  if (isLoading) {
    syncBorderBoxInset()
  }
})

const iconValue = computed(() => props.icon || preset.value?.icon)
const hasIcon = computed(() => !!(iconValue.value || slots.icon))

const appearance = computed(() => {
  const ui = mergedProps.value.ui
  const theme = resolveBtnTheme(props, !!(label.value || slots.label), hasIcon.value)

  const loaderSize = theme.loader()

  // A legacy callback may replace all defaults. A slot string only replaces conflicting classes.
  function resolve(
    slot: keyof IBtnUi,
    callback?: (payload: { defaults: ReturnType<typeof btnPartDefaults> }) => ClassType,
  ) {
    const all = slot === 'loader' ? loaderSize : theme[slot]()
    const classes = callback ? normalizeClass(callback({ defaults: btnPartDefaults(slot, all) })) : all

    return cn(slot === 'base' && preset.value?.color, classes, ui?.[slot])
  }

  return {
    containerClass: resolve('base', ui?.containerClass),
    containerStyle: ui?.containerStyle?.(),
    iconClass: resolve('icon', ui?.iconClass),
    iconStyle: ui?.iconStyle?.(),
    labelClass: resolve('label', ui?.labelClass),
    labelStyle: { ...ui?.labelStyleObj, ...ui?.labelStyle?.() },
    focusHelperClass: resolve('focusHelper', ui?.focusHelperClass),
    focusHelperStyle: [borderBoxInset.value, ui?.focusHelperStyle?.()],
    loadingClass: resolve('loading', ui?.loadingClass),
    // (with an icon, the loading cover sits in the icon box, not over the border)
    loadingStyle: [hasIcon.value ? undefined : borderBoxInset.value, ui?.loadingStyle?.()],
    loaderClass: resolve('loader', ui?.loaderClass),
    loaderStyle: ui?.loaderStyle?.(),
    loaderSize: loaderSize || undefined,
  }
})

const resolvedIcon = computed(() => {
  // Preset icons historically render as classes; canonical names still opt into Icon.
  return resolveIconValue(props.icon || [preset.value?.icon])
})

// The form field name is independent of the accessible name.
const rootName = computed(() => {
  const value = props.name ?? label.value

  return value ? String(value) : undefined
})

// An explicit aria-label falls through. Leave visible slot content to the browser.
// Older saved buttons can have just an icon. Use its words as a last resort.
const rootLabel = computed(() => {
  if (label.value) {
    return String(label.value)
  }
  if (slots.label) {
    return undefined
  }
  if (props.tooltip?.label) {
    return String(props.tooltip.label)
  }
  if (slots.default) {
    return undefined
  }

  const action = !props.icon && preset.value ? String(props.preset).toLowerCase() : resolvedIcon.value.name?.split(':').at(-1)

  return action?.replace(/[-_]+/g, ' ')
})
</script>

<template>
  <a
    v-if="isLink"
    ref="element"
    :data-ripple="!disabled && ripple ? '' : undefined"
    v-bind="rootProps"
    :name="rootName"
    :aria-label="rootLabel"
    data-slot="btn"
    :data-size="size"
    :data-disabled="disabled || undefined"
    :data-loading="loading || undefined"
    class="btn group/btn"
    :class="[classes, appearance.containerClass]"
    :style="appearance.containerStyle"
    @click="handleRootClick"
  >
    <span
      v-if="hasIcon || loading"
      :class="hasIcon ? 'relative inline-flex shrink-0 items-center justify-center' : 'contents'"
      :data-slot="hasIcon ? 'icon-box' : undefined"
    >
      <slot name="icon">
        <IconRenderer
          v-if="resolvedIcon.name"
          :name="resolvedIcon.name"
          data-slot="icon"
          class="btn-icon"
          :class="[resolvedIcon.classes, appearance.iconClass]"
          :style="appearance.iconStyle"
        />

        <div
          v-else-if="iconValue"
          data-slot="icon"
          class="btn-icon"
          :class="[resolvedIcon.classes, appearance.iconClass]"
          :style="appearance.iconStyle"
        />
      </slot>

      <div
        v-if="loading"
        data-slot="loading"
        class="btn-loading"
        :class="appearance.loadingClass"
        :style="appearance.loadingStyle"
        @click.stop.prevent
      >
        <Loader
          :variant="loaderVariant"
          :color="loadingColor ?? (hasIcon ? 'fill-current' : undefined)"
          :size="appearance.loaderSize"
          data-slot="loader"
          class="btn-loader"
          :ui="{ base: appearance.loaderClass }"
          :style="appearance.loaderStyle"
        />
      </div>
    </span>

    <span
      v-if="labelBreakpointClass"
      class="btn__label-breakpoint"
    >
      <slot
        name="label"
        :ui="mergedProps.ui"
        :style="appearance.labelStyle"
      >
        <div
          v-if="label"
          data-slot="label"
          class="btn-label"
          :class="[appearance.labelClass, labelOverflowClass]"
          :style="appearance.labelStyle"
        >
          {{ label }}
        </div>
      </slot>
    </span>

    <slot
      v-else
      name="label"
      :ui="mergedProps.ui"
      :style="appearance.labelStyle"
    >
      <div
        v-if="label"
        data-slot="label"
        class="btn-label"
        :class="[appearance.labelClass, labelOverflowClass]"
        :style="appearance.labelStyle"
      >
        {{ label }}
      </div>
    </slot>

    <slot />

    <!-- Tooltip -->
    <LazyTooltip
      v-if="tooltip || $slots.tooltip"
      :reference-target="element"
      :offset="8"
      v-bind="tooltip?.props"
    >
      <slot
        v-if="tooltip?.label || $slots.tooltip"
        name="tooltip"
      >
        {{ tooltip?.label }}
      </slot>
    </LazyTooltip>

    <!-- Hover focus helper -->
    <span
      v-if="!noHoverEffect"
      data-slot="focus-helper"
      class="btn-focus-helper"
      :class="appearance.focusHelperClass"
      :style="appearance.focusHelperStyle"
      tabindex="-1"
    />
  </a>

  <button
    v-else
    ref="element"
    :data-ripple="!disabled && ripple ? '' : undefined"
    v-bind="rootProps"
    :name="rootName"
    :aria-label="rootLabel"
    data-slot="btn"
    :data-size="size"
    :data-disabled="disabled || undefined"
    :data-loading="loading || undefined"
    class="btn group/btn"
    :class="[classes, appearance.containerClass]"
    :style="appearance.containerStyle"
    @click="handleRootClick"
  >
    <span
      v-if="hasIcon || loading"
      :class="hasIcon ? 'relative inline-flex shrink-0 items-center justify-center' : 'contents'"
      :data-slot="hasIcon ? 'icon-box' : undefined"
    >
      <slot name="icon">
        <IconRenderer
          v-if="resolvedIcon.name"
          :name="resolvedIcon.name"
          data-slot="icon"
          class="btn-icon"
          :class="[resolvedIcon.classes, appearance.iconClass]"
          :style="appearance.iconStyle"
        />

        <div
          v-else-if="iconValue"
          data-slot="icon"
          class="btn-icon"
          :class="[resolvedIcon.classes, appearance.iconClass]"
          :style="appearance.iconStyle"
        />
      </slot>

      <div
        v-if="loading"
        data-slot="loading"
        class="btn-loading"
        :class="appearance.loadingClass"
        :style="appearance.loadingStyle"
        @click.stop.prevent
      >
        <Loader
          :variant="loaderVariant"
          :color="loadingColor ?? (hasIcon ? 'fill-current' : undefined)"
          :size="appearance.loaderSize"
          data-slot="loader"
          class="btn-loader"
          :ui="{ base: appearance.loaderClass }"
          :style="appearance.loaderStyle"
        />
      </div>
    </span>

    <span
      v-if="labelBreakpointClass"
      class="btn__label-breakpoint"
    >
      <slot
        name="label"
        :ui="mergedProps.ui"
        :style="appearance.labelStyle"
      >
        <div
          v-if="label"
          data-slot="label"
          class="btn-label"
          :class="[appearance.labelClass, labelOverflowClass]"
          :style="appearance.labelStyle"
        >
          {{ label }}
        </div>
      </slot>
    </span>

    <slot
      v-else
      name="label"
      :ui="mergedProps.ui"
      :style="appearance.labelStyle"
    >
      <div
        v-if="label"
        data-slot="label"
        class="btn-label"
        :class="[appearance.labelClass, labelOverflowClass]"
        :style="appearance.labelStyle"
      >
        {{ label }}
      </div>
    </slot>

    <slot />

    <!-- Tooltip -->
    <LazyTooltip
      v-if="tooltip || $slots.tooltip"
      :reference-target="element"
      :offset="8"
      v-bind="tooltip?.props"
    >
      <slot
        v-if="tooltip?.label || $slots.tooltip"
        name="tooltip"
      >
        {{ tooltip?.label }}
      </slot>
    </LazyTooltip>

    <!-- Hover focus helper -->
    <span
      v-if="!noHoverEffect"
      data-slot="focus-helper"
      class="btn-focus-helper"
      :class="appearance.focusHelperClass"
      :style="appearance.focusHelperStyle"
      tabindex="-1"
    />
  </button>
</template>

<style lang="scss" scoped>
a.btn:not(.no-underline):hover {
  text-decoration-line: underline;
}

.no-active {
  color: var(--color-ink);
}

// The container sizes, so a label goes where the container's `@…:` classes switch
$label-breakpoints: (
  'xs': 20rem,
  'sm': 24rem,
  'md': 28rem,
  'lg': 32rem,
  'xl': 36rem,
  '2xl': 42rem,
  '3xl': 48rem,
  '4xl': 56rem,
  '5xl': 64rem,
  '6xl': 72rem,
  '7xl': 80rem,
);

.btn__label-breakpoint {
  display: contents;
}

// Without a container around the button, no query matches and the label shows
@each $name, $width in $label-breakpoints {
  @container (width < #{$width}) {
    .btn.label-breakpoint--#{$name} {
      padding-inline: 0 !important;

      .btn__label-breakpoint {
        display: none;
      }
    }
  }
}
</style>
