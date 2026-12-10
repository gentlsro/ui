<script setup lang="ts" vapor>
// Types
import type { IValueFormatterProps } from './types/value-formatter-props.type'

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(defineProps<IValueFormatterProps>(), {
  ...getComponentProps('valueFormatter'),
})

const { currentLocale } = useLocale()

// The server's zone while hydrating its text, then the browser's
const timeZone = useDisplayTimeZone()

const formattedValue = computed(() => {
  return formatValue(props.value, props.row, {
    dataType: props.dataType,
    format: props.format,
    emptyValue: props.emptyValue,
    predictDataType: props.predictDataType,
    comparator: props.comparator,
    localeIso: currentLocale.value.code,
    source: props.source,
    timeZone: timeZone.value,
  })
})

const formattedOriginalValue = computed(() => {
  return formatValue(props.previousValue, props.row, {
    dataType: props.dataType,
    format: props.format,
    emptyValue: props.emptyValue,
    predictDataType: props.predictDataType,
    comparator: props.comparator,
    localeIso: currentLocale.value.code,
    source: props.source,
    timeZone: timeZone.value,
  })
})

const isEmptyValue = computed(() => {
  return isNil(formattedValue.value)
    || formattedValue.value === ''
    || formattedValue.value === props.emptyValue
})

const isEmptyOriginalValue = computed(() => {
  return isNil(formattedOriginalValue.value)
    || formattedOriginalValue.value === ''
    || formattedOriginalValue.value === props.emptyValue
})
</script>

<template>
  <slot :val="formattedValue">
    <span
      data-slot="value"
      v-bind="$attrs"
    >
      {{ isEmptyValue ? emptyValueString : formattedValue }}
    </span>
  </slot>

  <slot
    name="previousValue"
    :val="formattedOriginalValue"
  >
    <span
      v-if="previousValue !== undefined"
      data-slot="previous-value"
      v-bind="$attrs"
    >
      {{ isEmptyOriginalValue ? emptyValueString : formattedOriginalValue }}
    </span>
  </slot>
</template>
