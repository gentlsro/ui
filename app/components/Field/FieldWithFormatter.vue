<script setup lang="ts" vapor>
// Types
import type { IFieldWithFormatterProps } from './types/field-with-formatter.type'

// Functions
import { useFieldUtils } from './functions/useFieldUtils'

const props = withDefaults(defineProps<IFieldWithFormatterProps>(), {
  ...getComponentProps('fieldWithFormatter'),
})

const { getFieldProps } = useFieldUtils()

const fieldProps = getFieldProps(props)
const formatterProps = reactivePick(props, [
  'dataType',
  'format',
  'emptyValueString',
  'row',
  'emptyValue',
  'previousValue',
  'predictDataType',
])
</script>

<template>
  <Field
    v-bind="fieldProps"
    has-content
    :ui
    :model-value
  >
    <template
      v-if="$slots.label"
      #label="labelProps"
    >
      <slot
        name="label"
        v-bind="labelProps"
      />
    </template>

    <template
      v-if="$slots.prepend"
      #prepend
    >
      <slot name="prepend" />
    </template>

    <ValueFormatter
      v-bind="formatterProps"
      :value="modelValue"
      :comparator
      :source
    >
      <template
        v-if="previousValue !== undefined"
        #previousValue="{ val }"
      >
        <span
          data-slot="previous-value"
          class="ml-2 text-xs text-subtle line-through"
        >
          {{ val }}
        </span>
      </template>
    </ValueFormatter>

    <template
      v-if="$slots.hint"
      #hint
    >
      <slot name="hint" />
    </template>

    <template
      v-if="$slots.append"
      #append
    >
      <slot name="append" />
    </template>
  </Field>
</template>
