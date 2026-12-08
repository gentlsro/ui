<script setup lang="ts" vapor>
// Types
import type { IInputWrapperLayoutProps } from './types/input-wrapper-layout-props.type'

defineProps<IInputWrapperLayoutProps>()
</script>

<template>
  <div
    data-slot="body"
    class="input-wrapper__inside"
    :class="ui.box"
    :data-label="hasLabel || undefined"
  >
    <!-- Input -->
    <div
      data-slot="field"
      class="input-wrapper__input input-wrapper__inside-input input-wrapper__focusable"
      :class="ui.field"
    >
      <slot name="input" />
    </div>

    <!-- Background filler: hides a scrolled value behind the label -->
    <div
      v-if="hasLabel"
      class="input-wrapper__inside-background-filler"
    />

    <!-- Border -->
    <div
      data-slot="border"
      class="input-wrapper__inside-border input-wrapper-border"
      :class="ui.border"
    />

    <!-- Prepend -->
    <div
      data-slot="prepend"
      class="input-wrapper__prepend input-wrapper__inside-prepend input-wrapper__focusable"
      :class="ui.prepend"
    >
      <slot name="prepend" />
    </div>

    <!-- Loading -->
    <div
      data-slot="loading"
      class="input-wrapper__inside-loading input-wrapper__focusable"
      :class="ui.loading"
    >
      <slot name="loading" />
    </div>

    <!-- Append -->
    <div
      data-slot="append"
      class="input-wrapper__inside-append input-wrapper__focusable"
      :class="ui.append"
    >
      <slot name="append" />
    </div>

    <!-- Label -->
    <div
      v-if="$slots.label"
      data-slot="label-container"
      class="input-wrapper__inside-label"
      :class="ui.label"
    >
      <slot name="label" />
    </div>

    <!-- Errors & Hint -->
    <div
      data-slot="below"
      class="input-wrapper__inside-error"
    >
      <slot name="hint" />
      <slot name="error" />
    </div>
  </div>
</template>

<style scoped>
.input-wrapper__inside {
  display: grid;
  align-items: center;
  grid-template-areas:
    'prepend input loading append'
    'prepend input loading append'
    'nothing error error   error';
  grid-template-columns: auto 1fr auto auto;
  grid-template-rows: 18px 1fr auto;
}

/* (an extra small or small field has a shorter label row) */
[data-slot="input-wrapper"]:is([data-size='xs'], [data-size='sm']) > .input-wrapper__inside {
  grid-template-rows: 16px 1fr auto;
}

/* Positioned: the label, absolute, starts where the value does, after a prepend. Over the value's rows it lets a tap
   through to the input; its hint takes pointer events of its own (InputLabel) */
.input-wrapper__inside-label {
  position: relative;
  grid-column: 2 / 3;
  grid-row: 1 / 3;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.input-wrapper__inside-input {
  grid-area: input;
}

.input-wrapper__inside-prepend {
  grid-area: prepend;
}

.input-wrapper__inside-loading {
  grid-area: loading;
}

.input-wrapper__inside-append {
  grid-area: append;
}

.input-wrapper__inside-error {
  grid-area: error;
  padding-inline: 0.75rem;
}

.input-wrapper__inside-border {
  grid-column: 1 / -1;
  grid-row: 1 / 3;
}

.input-wrapper__inside-background-filler {
  position: absolute;
  grid-column: 2 / 3;
  grid-row: 1 / 2;
  width: 100%;
  height: 100%;
  pointer-events: none;
  border-top-left-radius: var(--input-radius);
  border-top-right-radius: var(--input-radius);
  background-color: inherit;
}

/* With a label above the value, a prepend and the append's text (a unit, a suffix: a span or a labelled button, in the
   append or its wrapper) sit on the value's line, half the label's offset below the middle; icons (clear, step, a
   dropdown or picker icon) and buttons stay in the middle of the field */
.input-wrapper__inside[data-label] {
  --valueLineOffset: 7px;
}

[data-slot="input-wrapper"]:is([data-size='xs'], [data-size='sm']) > .input-wrapper__inside[data-label] {
  --valueLineOffset: 6px;
}

.input-wrapper__inside[data-label] > .input-wrapper__inside-prepend,
.input-wrapper__inside[data-label] > .input-wrapper__inside-append :deep(> :is(span, .btn.has-label)),
.input-wrapper__inside[data-label] > .input-wrapper__inside-append :deep(> div > :is(span, .btn.has-label)) {
  transform: translateY(var(--valueLineOffset));
}
</style>
