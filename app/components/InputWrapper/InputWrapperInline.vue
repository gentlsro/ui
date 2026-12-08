<script setup lang="ts" vapor>
// Types
import type { IInputWrapperLayoutProps } from './types/input-wrapper-layout-props.type'

defineProps<IInputWrapperLayoutProps>()
</script>

<template>
  <div
    data-slot="body"
    class="input-wrapper__inline"
  >
    <!-- Label -->
    <div
      data-slot="label-container"
      class="input-wrapper__inline-label"
      :class="ui.label"
    >
      <slot name="label" />
    </div>

    <!-- Input wrapper -->
    <div class="input-wrapper__inline-input input-wrapper__focusable">
      <!-- Border -->
      <div
        data-slot="border"
        class="input-wrapper__inline-border input-wrapper-border"
        :class="[ui.border, ui.box]"
      />

      <!-- Prepend -->
      <div
        data-slot="prepend"
        class="input-wrapper__prepend input-wrapper__inline-input-prepend"
        :class="ui.prepend"
      >
        <slot name="prepend" />
      </div>

      <!-- Input -->
      <div
        data-slot="field"
        class="input-wrapper__input input-wrapper__inline-input-input"
        :class="ui.field"
      >
        <slot name="input" />
      </div>

      <!-- Loading -->
      <div
        data-slot="loading"
        class="input-wrapper__inline-input-loading"
        :class="ui.loading"
      >
        <slot name="loading" />
      </div>

      <!-- Append -->
      <div
        data-slot="append"
        class="input-wrapper__inline-input-append"
        :class="ui.append"
      >
        <slot name="append" />
      </div>

      <!-- Errors & Hint -->
      <div
        data-slot="below"
        class="input-wrapper__inline-input-error"
      >
        <slot name="error" />
        <slot name="hint" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.input-wrapper__inline {
  display: flex;
  flex-direction: column;
}

.input-wrapper__inline-label,
.input-wrapper__inline :slotted(*) {
  flex-shrink: 0;
}

.input-wrapper__inline-input {
  display: grid;
  align-items: center;
  flex-shrink: 1;
  grid-template-areas:
    'prepend input loading append'
    'error   error error   error';
  grid-template-columns: auto 1fr auto auto;
  grid-template-rows: 1fr auto;
}

.input-wrapper__inline-border {
  grid-column: 1 / -1;
  grid-row: 1 / 2;
}

.input-wrapper__inline-input-prepend {
  grid-area: prepend;
}

.input-wrapper__inline-input-input {
  grid-area: input;
}

.input-wrapper__inline-input-loading {
  grid-area: loading;
}

.input-wrapper__inline-input-append {
  grid-area: append;
}

.input-wrapper__inline-input-error {
  grid-area: error;
  padding-inline: 0.25rem;
  line-height: 1;
}

/* From medium screens the label sits beside the field, at least as tall as it so it lines up */
@media (min-width: 768px) {
  .input-wrapper__inline {
    flex-direction: row;
    align-items: flex-start;
    gap: 0.5rem;
  }

  .input-wrapper__inline-label {
    display: flex;
    align-items: center;
    overflow: hidden;
    min-height: var(--inline-label-height);
  }

  .input-wrapper__inline-input {
    flex-grow: 1;
    overflow: hidden;
  }
}

[data-slot="input-wrapper"][data-size='xs'] > .input-wrapper__inline {
  --inline-label-height: 1.75rem;
}

[data-slot="input-wrapper"][data-size='sm'] > .input-wrapper__inline {
  --inline-label-height: 2rem;
}

[data-slot="input-wrapper"][data-size='md'] > .input-wrapper__inline {
  --inline-label-height: 2.5rem;
}

[data-slot="input-wrapper"][data-size='lg'] > .input-wrapper__inline {
  --inline-label-height: 3rem;
}
</style>
