<script setup lang="ts" vapor generic="T extends CustomPresets = Record<string, never>">
// Types
import type { CSSProperties, VaporDirective } from 'vue'
import type { CustomPresets, IBtnProps } from './types/btn-props.type'

// Constants
import { BTN_DEFAULT_PROPS } from './constants/btn-default-props.constant'

// Theme
import { normalizeClass } from 'vue'
import { cn } from '../../theme/tv'

import IconRenderer from '../Icon/IconRenderer.vue'
import { useUILink } from '../Link/composables/useUILink'

// Directives
import { vRippleVapor as vRipple } from '../../directives/ripple.directive'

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
const element = shallowRef<HTMLButtonElement | HTMLAnchorElement>()

// Both explicit roots expose the actual DOM node through the same public contract.
const vRoot: VaporDirective<HTMLButtonElement | HTMLAnchorElement> = el => {
  element.value = el

  return () => {
    if (element.value === el) {
      element.value = undefined
    }
  }
}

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
  // The loading overlay only catches pointer clicks. Keyboard activation and
  // implicit form submission click the root itself, so cancel them here too
  // (prevents double submits and navigation while loading).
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

// The helper inherits the button's outer border radius, so it must cover the
// border box too; `inset-0` would place it inside the border where that radius
// is too large and leaves gaps in the corners. CSS cannot read the border width
// (it often comes from consumer classes), so measure it once after mount.
const focusHelperInset = ref<CSSProperties>()

function syncFocusHelperInset() {
  const el = element.value

  if (props.noHoverEffect || !el) {
    return
  }

  const style = getComputedStyle(el)

  focusHelperInset.value = {
    top: `-${style.borderTopWidth}`,
    right: `-${style.borderRightWidth}`,
    bottom: `-${style.borderBottomWidth}`,
    left: `-${style.borderLeftWidth}`,
  }
}

onMounted(() => {
  nextTick(syncFocusHelperInset)
})

// Each part's class: its `ui` callback over the theme's defaults (`BTN_DEFAULT_PROPS`), merged so a class that
// conflicts with a default replaces it. The preset's colour goes first, so a disabled button's colour wins over it
function resolve(callback: ((payload: { defaults: any }) => ClassType) | undefined, defaults: { all: string }, before?: string) {
  return cn(normalizeClass([before, callback ? callback({ defaults }) : defaults.all]))
}

const appearance = computed(() => {
  const ui = mergedProps.value.ui
  const defaults = BTN_DEFAULT_PROPS.ui
  const size = props.size ?? 'md'

  return {
    containerClass: resolve(ui?.containerClass, defaults.containerClass({
      align: props.align,
      noUppercase: props.noUppercase,
      noBold: props.noBold,
      noDim: props.noDim,
      round: props.round,
      rounded: props.rounded,
      outlined: props.outlined,
      stacked: props.stacked,
      disabled: props.disabled,
      disableStyle: props.disableStyle,
      loading: props.loading,
      noPressEffect: props.noPressEffect,
      hasLabel: !!(label.value || slots.label),
      size,
    }), preset.value?.color),
    containerStyle: ui?.containerStyle?.(),
    iconClass: resolve(ui?.iconClass, defaults.iconClass({ size })),
    iconStyle: ui?.iconStyle?.(),
    labelClass: resolve(ui?.labelClass, defaults.labelClass({ align: props.align, size })),
    labelStyle: { ...ui?.labelStyleObj, ...ui?.labelStyle?.() },
    focusHelperClass: resolve(ui?.focusHelperClass, defaults.focusHelperClass({
      disabled: props.disabled,
      loading: props.loading,
      noPressEffect: props.noPressEffect,
    })),
    focusHelperStyle: [focusHelperInset.value, ui?.focusHelperStyle?.()],
    loadingClass: resolve(ui?.loadingClass, defaults.loadingClass()),
    loadingStyle: ui?.loadingStyle?.(),
    loaderClass: resolve(ui?.loaderClass, defaults.loaderClass({ size })),
    loaderStyle: ui?.loaderStyle?.(),
  }
})

const loaderSize = computed(() => {
  return BTN_DEFAULT_PROPS.ui.loaderClass({ size: props.size ?? 'md' }).all || undefined
})

const iconValue = computed(() => {
  return props.icon || preset.value?.icon
})

const resolvedIcon = computed(() => {
  // Preset icons historically render as classes; canonical names still opt into Icon.
  return resolveIconValue(props.icon || [preset.value?.icon])
})

// The icon class is styling, never a name or a form field name
const rootName = computed(() => {
  const value = props.name ?? label.value

  return value ? String(value) : undefined
})

// An icon-only button is named by its tooltip or a consumer `aria-label`
// (which falls through over this). `name` is a form field name, not readable
// text, so it never names the button. A `#label` slot shows text of its own,
// which names the button, so a tooltip must not replace it. A missing or empty
// value renders no attribute, never "undefined" or "null".
const rootLabel = computed(() => {
  const value = label.value || (slots.label ? undefined : props.tooltip?.label)

  return value ? String(value) : undefined
})
</script>

<template>
  <a
    v-if="isLink"
    v-root
    v-ripple="!disabled && ripple"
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
          :class="[appearance.labelClass, noTruncate ? 'overflow-hidden' : 'truncate']"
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
        :class="[appearance.labelClass, noTruncate ? 'overflow-hidden' : 'truncate']"
        :style="appearance.labelStyle"
      >
        {{ label }}
      </div>
    </slot>

    <slot />

    <!-- Tooltip -->
    <Tooltip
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
    </Tooltip>

    <!-- Loading -->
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
        :color="loadingColor"
        :size="loaderSize"
        data-slot="loader"
        class="btn-loader"
        :class="appearance.loaderClass"
        :style="appearance.loaderStyle"
      />
    </div>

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
    v-root
    v-ripple="!disabled && ripple"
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
          :class="[appearance.labelClass, noTruncate ? 'overflow-hidden' : 'truncate']"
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
        :class="[appearance.labelClass, noTruncate ? 'overflow-hidden' : 'truncate']"
        :style="appearance.labelStyle"
      >
        {{ label }}
      </div>
    </slot>

    <slot />

    <!-- Tooltip -->
    <Tooltip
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
    </Tooltip>

    <!-- Loading -->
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
        :color="loadingColor"
        :size="loaderSize"
        data-slot="loader"
        class="btn-loader"
        :class="appearance.loaderClass"
        :style="appearance.loaderStyle"
      />
    </div>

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
