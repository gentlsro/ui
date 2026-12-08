<script setup lang="ts" vapor>
// Types
import type { IInputWrapperLayoutProps } from './types/input-wrapper-layout-props.type'

defineProps<IInputWrapperLayoutProps>()

// Layout
const isMounted = ref(false)
// With stackLabel=false, the empty label starts after the prepend (grid column 2).
// When focused or filled, it floats to the field's left edge using this width as
// a negative offset. Observe the actual prepend so resizing/hiding it stays correct;
// anchoring every label in column 1 would overlap the prepend in the empty state.
const prependEl = useTemplateRef<HTMLDivElement>('prependEl')
const prependWidth = ref(0)
const isLabelTransitionReady = ref(false)
let prependObserver: ResizeObserver | undefined
let transitionFrame = 0

function measurePrepend() {
  const element = prependEl.value
  if (!element) {
    return
  }

  const width = element.clientWidth
  if (isMounted.value && width === prependWidth.value) {
    return
  }

  // Grid movement and its negative offset must take effect together. Only
  // animate subsequent focus/value changes, never layout compensation.
  isLabelTransitionReady.value = false
  prependWidth.value = width
  cancelAnimationFrame(transitionFrame)
  transitionFrame = requestAnimationFrame(() => {
    transitionFrame = requestAnimationFrame(() => {
      isLabelTransitionReady.value = true
    })
  })
}

// Slot updates can change the grid before ResizeObserver delivers in WebKit.
onUpdated(measurePrepend)

onMounted(() => {
  const element = prependEl.value

  if (element) {
    measurePrepend()
    prependObserver = new ResizeObserver(measurePrepend)
    prependObserver.observe(element)
  }

  isMounted.value = true
})

onUnmounted(() => {
  prependObserver?.disconnect()
  cancelAnimationFrame(transitionFrame)
})
</script>

<template>
  <div
    data-slot="body"
    class="input-wrapper__regular"
    :data-label="hasLabel || undefined"
    :data-mounted="isMounted || undefined"
    :style="{
      '--prependWidth': `${-prependWidth}px`,
      '--labelLeftTransitionDuration': isLabelTransitionReady ? '0.15s' : '0s',
    }"
  >
    <!-- Label -->
    <div
      v-if="$slots.label"
      data-slot="label-container"
      class="input-wrapper__regular-label"
      :class="ui.label"
    >
      <slot name="label" />
    </div>

    <!-- Border -->
    <div
      data-slot="border"
      class="input-wrapper__regular-border input-wrapper-border"
      :class="[ui.border, ui.box]"
    />

    <!-- Prepend -->
    <div
      ref="prependEl"
      data-slot="prepend"
      class="input-wrapper__prepend input-wrapper__regular-prepend input-wrapper__focusable"
      :class="ui.prepend"
    >
      <slot name="prepend" />
    </div>

    <!-- Input -->
    <div
      data-slot="field"
      class="input-wrapper__input input-wrapper__regular-input input-wrapper__focusable"
      :class="ui.field"
    >
      <slot name="input" />
    </div>

    <!-- Loading -->
    <div
      data-slot="loading"
      class="input-wrapper__regular-loading input-wrapper__focusable"
      :class="ui.loading"
    >
      <slot name="loading" />
    </div>

    <!-- Append -->
    <div
      data-slot="append"
      class="input-wrapper__regular-append input-wrapper__focusable"
      :class="ui.append"
    >
      <slot name="append" />
    </div>

    <!-- Errors & Hint -->
    <div
      data-slot="below"
      class="input-wrapper__regular-error"
    >
      <slot name="hint" />
      <slot name="error" />
    </div>
  </div>
</template>

<style scoped>
.input-wrapper__regular {
  display: grid;
  align-items: center;
  grid-template-areas:
    'prepend  input loading append'
    'nothing4 error error   error';
  grid-template-columns: auto 1fr auto auto;
  grid-template-rows: 1fr auto;
}

.input-wrapper__regular[data-label] {
  grid-template-areas:
    'nothing  label nothing2 nothing3'
    'prepend  input loading  append'
    'nothing4 error error    error';
  grid-template-rows: 16px auto 1fr;
}

.input-wrapper__regular-label {
  position: relative;
  align-self: start;
  grid-column: 2 / -1;
  grid-row: 1 / 3;
  width: 100%;
  height: 100%;
}

/* Before mount (the server's render) a filled field's label spans the whole row: the prepend isn't measured yet */
[data-slot="input-wrapper"][data-filled] > .input-wrapper__regular:not([data-mounted]) > .input-wrapper__regular-label {
  grid-column: 1 / 5;
}

.input-wrapper__regular-border {
  grid-column: 1 / -1;
  grid-row: 1 / 2;
}

.input-wrapper__regular[data-label] > .input-wrapper__regular-border {
  grid-row: 2 / 3;
}

.input-wrapper__regular-prepend {
  grid-area: prepend;
}

.input-wrapper__regular-input {
  grid-area: input;
}

.input-wrapper__regular-loading {
  grid-area: loading;
}

.input-wrapper__regular-append {
  grid-area: append;
}

.input-wrapper__regular-error {
  display: flex;
  flex-direction: column;
  grid-area: error;
  padding-inline: 0.25rem;
}
</style>
