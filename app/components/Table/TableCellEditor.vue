<script setup lang="ts">
import { CurrencyInput, DynamicInput, Field, NumberInput, Selector } from '#components'

// Types
import type { IRowColumn } from './types/table-row-column.type'

// Functions
import { isTableBooleanCheckbox } from './functions/table-toggle-boolean-cell'
import { getInputByDataType } from '../Inputs/DynamicInput/constants/input-by-datatype'

// Store
import { useTableStore } from './stores/table.store'

type IProps = {
  row: IItem
  column: IRowColumn

  /** The draft as the cell would show it: a checkbox's label */
  valueFormatted?: any
}

const props = defineProps<IProps>()

// Store
const { isCardView, isSavingRow } = useTableStore()

const editorComponent = computed(() => props.column.column.editComponent?.component ?? DynamicInput)

const editorProps = computed(() => {
  const { row, column: { column, isEditable } } = props
  const editor = column.editComponent
  const options = typeof editor?.props === 'function' ? editor.props({ row, column }) : editor?.props
  const isDynamic = editorComponent.value === DynamicInput
  const component = isDynamic ? getInputByDataType(column.dataType).component : editorComponent.value
  const label = column._label
  const fieldEditor = component === Selector || component === Field
  const compact = !isCardView.value

  return {
    ...(isDynamic && { dataType: column.dataType }),
    ...options,
    ...(isTableBooleanCheckbox(column) && {
      label: options?.label ?? props.valueFormatted,
      ui: { label: 'text-[0.8125rem]', box: 'border-solid', ...options?.ui },
    }),
    'disabled': isSavingRow.value || !isEditable || options?.disabled,
    'aria-label': options?.['aria-label'] ?? label,
    ...(fieldEditor
      ? { controlAttrs: { 'aria-label': label, ...options?.controlAttrs } }
      : { inputProps: { 'aria-label': label, ...options?.inputProps } }),
    ...(compact && (component === NumberInput || component === CurrencyInput) && { step: 0 }),
    ...(compact && component === Selector && {
      noMenuMatchWidth: options?.noMenuMatchWidth ?? true,
      menuProps: {
        offset: 4,
        ...options?.menuProps,
        class: ['min-w-[min(11rem,var(--available-width,100vw))]', options?.menuProps?.class],
      },
    }),
  }
})
</script>

<template>
  <!-- The value, size and class fall through from the cell -->
  <Component
    :is="editorComponent"
    v-bind="editorProps"
  />
</template>
