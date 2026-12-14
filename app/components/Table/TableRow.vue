<script setup lang="ts">
// NOTE: This is intentionally done in a single component to prevent spamming
// unnecessary creation of vue components for each cell and to keep consistency
// between card and regular views

import { Checkbox, CurrencyInput, DynamicInput, Field, NumberInput, Selector, UILink } from '#components'
import { isBooleanDataType, parseBool } from '#imports'

// Types
import type { ITableProps } from './types/table-props.type'
import type { IRowColumn } from './types/table-row-column.type'

// Models
import type { TableColumn } from './models/table-column.model'

// Functions
import { tableSelectRow } from './functions/table-select-row'
import { tableIsCellEditable } from './functions/table-is-cell-editable'
import { isTableBooleanCheckbox } from './functions/table-toggle-boolean-cell'
import { tableIsNumericColumn } from './functions/table-is-numeric-column'
import { getInputByDataType } from '../Inputs/DynamicInput/constants/input-by-datatype'

// Composables
import { useTableRowEditing } from './composables/useTableRowEditing'

// Store
import { useTableStore } from './stores/table.store'

// Components
import TableDetailToggle from './TableDetailToggle.vue'
import TableDetailPanel from './TableDetailPanel.vue'

type IProps = Pick<ITableProps<any>, 'editable' | 'freeze' | 'to' | 'showCopyBtn' | 'toLinkProps'> & {
  row: any | any[]
  index: number
  visibleColumns: TableColumn[]
}

defineOptions({ inheritAttrs: false })
const props = defineProps<IProps>()

// Utils
const { currentLocaleCode } = useLocale()

// Helpers
function handleCopyBtnFormat(value: any) {
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value, null, 2)
    } catch {
      return value
    }
  } else {
    return value
  }
}

// Store
const tableStore = useTableStore()
const {
  rowKey,
  selection,
  selectionByKey,
  selectionConfig,
  isRowSelected,
  rowsColumnCount,
  isCardView,
  cellEdit,
  isSavingRow,
  rowSaveError,
  isEditingCell,
  getCellEdit,
  updateCellEditValue,
  isEditingRow,
  emits,
  rowClickable,
  customData,
  displayTimeZone,
  classes,
  rowClassFnc,
  rowStyleFnc,
  isGrid,
  hasTableRoles,
  cellRole,
  columnIndexByField,
  gridFirstRowIndex,
  hasRowDetail,
  hasDetailToggle,
  isDetailRowTrigger,
  isRowExpanded,
  detailOffsetBefore,
  expandRow,
  isGrouped,
  groupLevels,
  getRowPosition,
  visibleColumns: tableColumns,
} = tableStore

// The whole-row link sits under the cells; the first cell owns it, so it is announced inside a cell
const rowLinkId = useId()

const {
  isEditableRow,
  isFullRowEdit,
  isSelectedCell,
  handleEditRow,
  handleRowEditKeydown,
  handleSelectCell,
  handleEditCell,
  handleSaveCellEditValue,
  handleCancelEditCell,
  handleToggleBoolean,
} = useTableRowEditing(tableStore, toRef(props, 'editable'))

function handleRowActionsClick(ev: MouseEvent) {
  if (ev.target instanceof Element && ev.currentTarget instanceof Node
    && ev.target.closest('a[href]')?.contains(ev.currentTarget)) {
    ev.preventDefault()
  }
}

// Consumer slots forwarded by `TableContent` receive the same payload as the table's own slots
function getCellSlotProps(row: IItem, column: IRowColumn) {
  return { row, column: column.column, value: column.value, index: props.index, customData: customData.value }
}

function getRowInsideSlotProps(row: IItem, mode: 'card' | 'row') {
  return { mode, row, index: props.index, customData: customData.value }
}

function hasSaveError(row: IItem) {
  return (!!rowSaveError.value && isEditingRow(row))
    || tableStore.failedCellSaves.value.some(draft => draft.key === row[rowKey.value])
}

function getRowActions(rowData: typeof rowDataArray.value[number]) {
  const isEditing = isEditingRow(rowData.row)

  return {
    row: rowData.row,
    mode: isCardView.value ? 'card' as const : 'row' as const,
    isEditing,
    isModified: isEditing && tableStore.isCellEditModified.value,
    canEdit: isFullRowEdit.value && tableStore.visibleColumns.value.some(column => tableIsCellEditable(rowData.row, column)),
    disabled: isSavingRow.value || (isEditingCell.value && !isEditing),
    isSaving: isEditing && isSavingRow.value,
    error: isEditing ? rowSaveError.value : undefined,
    edit: () => handleEditRow(rowData),
    save: () => {
      if (isEditingRow(rowData.row)) {
        handleSaveCellEditValue()
      }
    },
    cancel: () => {
      if (isEditingRow(rowData.row)) {
        handleCancelEditCell()
      }
    },
  }
}

function formatCellValue(row: IItem, column: TableColumn, value: unknown) {
  return formatValue(value, row, {
    format: column.format,
    dataType: column.dataType,
    comparator: column.comparator,
    localeIso: currentLocaleCode.value,
    source: { type: 'component', name: 'TableRow' },
    timeZone: displayTimeZone.value,
  })
}

const rowDataArray = computed(() => {
  const rowArray = Array.isArray(props.row)
    ? props.row
    : [props.row]

  return rowArray.map((row: any) => {
    return {
      row,
      isSelectable: !selectionConfig.value?.disabled?.(row),
      rowKey: row[rowKey.value],
      columns: props.visibleColumns
        .map(col => {
          if ((col.field === '_selectable' || col.field === '_expandable') && isCardView.value) {
            return undefined
          }

          const isEditable = isEditableRow.value && tableIsCellEditable(row, col)

          const pending = tableStore.pendingCell(row, col.field)
          const cellValue = pending ? pending.value : col.valueGetter(row)
          const cellFormattedValue = formatCellValue(row, col, cellValue)

          let displayComponent: any
          if (col.displayComponent) {
            displayComponent = {
              component: markRaw(col.displayComponent.component),
              props: typeof col.displayComponent.props === 'function'
                ? col.displayComponent.props({ row, column: col })
                : col.displayComponent.props,
            }
          }

          const columnCellStyle = typeof col.cellStyle === 'function'
            ? col.cellStyle(row)
            : col.cellStyle

          const columnCellClass = typeof col.cellClass === 'function'
            ? col.cellClass(row)
            : col.cellClass

          return {
            id: col.field,
            value: cellValue,
            saving: !!pending,
            displayComponent,
            valueFormatted: cellFormattedValue,
            column: col,
            isEditable,
            isNumeric: tableIsNumericColumn(col),
            cellStyle: Object.assign({}, columnCellStyle, tableStore.getFrozenStyle(col), { '--colWidth': tableStore.getColumnWidth(col) }),
            cellClass: columnCellClass,
            link: {
              to: col.link?.(row) || undefined,
              ...col.linkProps,
            },
          }
        })
        .filter(Boolean) as IRowColumn[],
    }
  })
})

const rowClassArray = computed(() => {
  const rowArray = Array.isArray(props.row)
    ? props.row
    : [props.row]

  const isAlternate = !!(getRowPosition(rowArray[0], props.index) % 2) && !isCardView.value

  return rowArray.map(row => [
    isCardView.value ? classes.value.rowCard : classes.value.row,
    isAlternate && classes.value.alternateRow,
    rowClassFnc.value?.(row),
  ])
})

const rowStyleArray = computed(() => {
  const rowArray = Array.isArray(props.row)
    ? props.row
    : [props.row]

  return rowArray.map(row => rowStyleFnc.value?.(row))
})

// Whole-row and cell links must be sibling anchors. Wrapping cells in an
// anchor produces invalid nested links and the browser repairs SSR markup.
const rowTargets = computed(() => rowDataArray.value.map(row => props.to?.(row.row, { rowKey: rowKey.value })))

function getRowLinkLabel(row: typeof rowDataArray.value[number]) {
  return row.columns.map(column => column.valueFormatted).filter(value => !isNil(value) && value !== '').join(' ') || String(row.rowKey)
}

// A value cut off by its column shows in full on hover
function handleCellHover(ev: MouseEvent) {
  const el = (ev.target as HTMLElement).closest?.('.td > span:not(.td-label), .td-value > span, .td .link')

  if (!(el instanceof HTMLElement)) {
    return
  }

  if (el.scrollWidth > el.clientWidth) {
    el.title = el.textContent?.trim() ?? ''
  } else {
    el.removeAttribute('title')
  }
}

function handleSelectToggle(row: IItem, ev?: MouseEvent) {
  const isCtrl = ev && !(ev.ctrlKey || ev.metaKey)
  const isLink = ev && ev.target instanceof HTMLAnchorElement

  if (isLink) {
    ev.stopPropagation()

    return
  }

  tableSelectRow({
    row,
    selection,
    selectionConfig: selectionConfig.value,
    rowKey: rowKey.value,
    selectionByKey: selectionByKey.value,
    isSet: isCtrl,
  })

  if (isCtrl) {
    ev.preventDefault()
    ev.stopPropagation()
  }
}

function handleRowClick(payload: { row: IItem, ev?: MouseEvent }) {
  if (rowClickable.value) {
    emits.value.rowClick(payload)
  }

  handleDetailRowClick(payload.row, payload.ev)
}

// `trigger: 'row'` toggles the detail on a row click: not on a link, a control or a text selection, and not when
// `to` owns the click
function handleDetailRowClick(row: IItem, ev?: MouseEvent) {
  if (!isDetailRowTrigger.value || props.to || !ev) {
    return
  }

  const target = ev.target instanceof Element ? ev.target : undefined
  const isControl = target?.closest('a, button, input, select, textarea, label, [role="button"], [contenteditable], [data-slot="detail-row"]')

  if (isControl || !!window.getSelection()?.toString()) {
    return
  }

  expandRow(get(row, rowKey.value))
}

function getEditComponentProps(row: IItem, column: IRowColumn) {
  const editor = column.column._editComponent
  const options = typeof editor.props === 'function' ? editor.props({ row, column: column.column }) : editor.props
  const component = editor.component === DynamicInput
    ? getInputByDataType(column.column.dataType).component
    : editor.component
  const label = column.column._label
  const fieldEditor = component === Selector || component === Field
  const compact = !isCardView.value

  return {
    ...(editor.component === DynamicInput && { dataType: column.column.dataType }),
    ...options,
    ...(isTableBooleanCheckbox(column.column) && {
      label: options?.label ?? formatCellValue(row, column.column, getCellEdit(row, column.column.field)?.value),
      ui: { label: 'text-[0.8125rem]', box: 'border-solid', ...options?.ui },
    }),
    'disabled': isSavingRow.value || !column.isEditable || options?.disabled,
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
}
</script>

<template>
  <div
    v-if="isCardView"
    data-slot="split"
    class="tr-split"
    :class="classes.split"
    :data-card-editing="cellEdit.length > 0 || undefined"
    :data-detail="hasRowDetail || undefined"
    :style="{ '--cols': rowsColumnCount }"
  >
    <!-- Card view -->
    <div
      v-for="(rowData, idx) in rowDataArray"
      :key="idx"
      v-bind="$attrs"
      data-slot="row"
      class="tr"
      :class="rowClassArray[idx]"
      :style="rowStyleArray[idx]"
      data-view="card"
      :data-save-error="hasSaveError(rowData.row) || undefined"
      :data-expanded="isRowExpanded(rowData.row) || undefined"
      :data-key="rowData.rowKey"
      :data-selected="isRowSelected(rowData.row) || undefined"
      :data-selectable="rowData.isSelectable || undefined"
      :data-clickable="rowClickable || undefined"
      :data-editable="isEditableRow || undefined"
      :data-row-link="!!rowTargets[idx] || undefined"
      @keydown="handleRowEditKeydown(rowData.row, $event)"
      @click="[
        handleSelectToggle(rowData.row, $event),
        handleRowClick({ row: rowData.row, ev: $event }),
      ]"
    >
      <UILink
        v-if="rowTargets[idx]"
        v-bind="toLinkProps"
        :to="rowTargets[idx]"
        :aria-label="getRowLinkLabel(rowData)"
        data-slot="row-link"
        class="row-link"
        :class="classes.rowLink"
        @click.stop="handleRowClick({ row: rowData.row, ev: $event })"
      />
      <TableDetailToggle
        v-if="hasDetailToggle"
        :row="rowData.row"
        :index="index * rowsColumnCount + idx"
        card
      />
      <template
        v-for="actions in [getRowActions(rowData)]"
        :key="actions.row[rowKey]"
      >
        <div
          v-if="$slots['row-actions'] || actions.canEdit"
          data-slot="row-actions"
          class="row-actions card-row-actions"
          :class="classes.rowActions"
          @click.capture="handleRowActionsClick"
          @click.stop
          @dblclick.stop
        >
          <slot
            name="row-actions"
            v-bind="actions"
          >
            <template v-if="actions.isEditing">
              <Btn
                size="xm"
                class="row-cancel-btn"
                preset="CLOSE"
                icon="i-material-symbols:close-rounded"
                :name="$t('general.cancel')"
                :aria-label="$t('general.cancel')"
                :title="$t('general.cancel')"
                :disabled="actions.isSaving"
                no-uppercase
                no-bold
                @click.stop.prevent="handleCancelEditCell"
              />

              <Btn
                size="xm"
                class="row-save-btn"
                preset="SAVE"
                icon="i-material-symbols:check-rounded"
                :name="$t('general.save')"
                :aria-label="$t('general.save')"
                :title="$t('general.save')"
                :disabled="actions.isSaving"
                :loading="actions.isSaving"
                no-uppercase
                @click.stop.prevent="handleSaveCellEditValue"
              />
            </template>
            <Btn
              v-else-if="actions.canEdit"
              size="xm"
              class="row-edit-btn"
              :data-key="actions.row[rowKey]"
              icon="i-material-symbols:edit-rounded"
              :name="$t('general.edit')"
              :aria-label="$t('general.edit')"
              :title="$t('general.edit')"
              :disabled="actions.disabled"
              no-uppercase
              no-bold
              @click.stop.prevent="actions.edit"
            />
          </slot>
        </div>
      </template>
      <div
        v-for="column in rowData.columns"
        :key="column.id"
        data-slot="card-cell"
        class="td"
        :style="column.cellStyle"
        :class="[classes.cardCell, column.cellClass]"
        :data-field="column.column.field"
        :data-key="rowData.rowKey"
        :data-editable="column.isEditable || undefined"
        :data-editing="!!getCellEdit(rowData.row, column.column.field) || undefined"
      >
        <!-- Label -->
        <span
          data-slot="card-label"
          class="td-label"
          :class="classes.cardLabel"
        >
          {{ column.column._label }}

        </span>

        <!-- Value -->
        <div
          data-slot="card-value"
          class="td-value"
          :class="classes.cardValue"
        >
          <!-- Editing -->
          <template v-if="!!getCellEdit(rowData.row, column.column.field)">
            <Component
              :is="column.column._editComponent.component"
              :model-value="getCellEdit(rowData.row, column.column.field)?.value"
              v-bind="getEditComponentProps(rowData.row, column)"
              size="sm"
              class="active-edit-cell grow"
              :no-border="false"
              @update:model-value="updateCellEditValue(rowData.row, column.column.field, $event)"
              @click.stop
            />

            <Btn
              v-if="!isFullRowEdit"
              size="xs"
              class="cancel-edit-btn"
              :class="classes.cardCancelBtn"
              preset="CLOSE"
              :aria-label="$t('general.cancel')"
              :disabled="isSavingRow"
              no-dim
              @click.stop.prevent="handleCancelEditCell"
            />

            <!-- Save button -->
            <Btn
              v-if="!isFullRowEdit"
              size="xs"
              preset="SAVE"
              :aria-label="$t('general.save')"
              :class="classes.cardSaveBtn"
              :disabled="isSavingRow"
              :loading="isSavingRow"
              @click.stop.prevent="handleSaveCellEditValue"
            />
          </template>

          <!-- Value -->
          <slot
            v-else
            :name="column.column.field"
            v-bind="getCellSlotProps(rowData.row, column)"
          >
            <Component
              :is="column.displayComponent?.component"
              v-if="column.displayComponent"
              v-bind="column.displayComponent?.props"
            />
            <Checkbox
              v-else-if="column.id === '_selectable'"
              :aria-label="$t('table.selectRow')"
              :model-value="isRowSelected(rowData.row)"
              size="sm"
              :readonly="!rowData.isSelectable"
              no-hover-effect
              :ui="{ label: 'text-[0.8125rem]' }"
              @update:model-value="handleSelectToggle(rowData.row)"
            />
            <Checkbox
              v-else-if="isBooleanDataType(column.column.dataType)"
              :model-value="column.value === null ? null : parseBool(column.value) === true"
              size="sm"
              :label="column.valueFormatted"
              :readonly="isFullRowEdit || !column.isEditable || !isTableBooleanCheckbox(column.column)"
              tabindex="-1"
              :no-hover-effect="isFullRowEdit || !column.isEditable || !isTableBooleanCheckbox(column.column)"
              :ui="{ label: 'text-[0.8125rem]', box: 'border-solid' }"
              @update:model-value="handleToggleBoolean(rowData.row, column)"
              @dblclick.stop
            />
            <UILink
              v-else-if="column.link?.to"
              v-bind="column.link"
              class="link"
              :class="classes.link"
              @click.stop
            >
              {{ column.valueFormatted }}
            </UILink>
            <span
              v-else
              :class="classes.cellInner"
            >
              {{ column.valueFormatted }}
            </span>
          </slot>

          <Btn
            v-if="column.isEditable && !isFullRowEdit && !getCellEdit(rowData.row, column.column.field)
              && !isTableBooleanCheckbox(column.column)"
            size="xs"
            class="edit-btn"
            :class="classes.cardEditBtn"
            icon="i-material-symbols:edit-rounded"
            :aria-label="`${$t('general.edit')} ${column.column._label}`"
            @click.stop.prevent="handleEditCell(rowData, column)"
          />
        </div>
      </div>

      <!-- Row detail: under the card's fields -->
      <div
        v-if="isRowExpanded(rowData.row)"
        data-slot="card-detail"
        :data-detail-key="rowData.rowKey"
        :class="classes.cardDetail"
        @click.stop
        @keydown.stop
      >
        <TableDetailPanel
          :row="rowData.row"
          :index="index * rowsColumnCount + idx"
          mode="card"
        >
          <template #default="ctx">
            <slot
              name="row-detail"
              v-bind="ctx"
            />
          </template>

          <template
            v-if="$slots['row-detail-loading']"
            #loading="loadingProps"
          >
            <slot
              name="row-detail-loading"
              v-bind="loadingProps"
            />
          </template>

          <template
            v-if="$slots['row-detail-error']"
            #error="errorProps"
          >
            <slot
              name="row-detail-error"
              v-bind="errorProps"
            />
          </template>
        </TableDetailPanel>
      </div>

      <!-- Used for absolutely position info/element -->
      <slot
        name="inner"
        v-bind="getRowInsideSlotProps(rowData.row, 'card')"
      />
    </div>
  </div>

  <div
    v-else-if="rowDataArray[0]"
    v-bind="$attrs"
    data-slot="row"
    class="tr"
    :class="rowClassArray[0]"
    :style="rowStyleArray[0]"
    data-view="row"
    :data-save-error="hasSaveError(rowDataArray[0].row) || undefined"
    :data-row-editing="(isFullRowEdit && isEditingRow(rowDataArray[0].row)) || undefined"
    :data-expanded="isRowExpanded(rowDataArray[0].row) || undefined"
    :data-selected="isRowSelected(rowDataArray[0].row) || undefined"
    :data-selectable="rowDataArray[0].isSelectable || undefined"
    :data-clickable="rowClickable || undefined"
    :data-editable="isEditableRow || undefined"
    :data-even="!!(getRowPosition(rowDataArray[0].row, index) % 2) || undefined"
    :data-row-link="!!rowTargets[0] || undefined"
    :role="hasTableRoles ? 'row' : undefined"
    :aria-rowindex="hasTableRoles ? gridFirstRowIndex + index + detailOffsetBefore(index) : undefined"
    :aria-level="hasTableRoles && isGrid && isGrouped ? groupLevels.length + 1 : undefined"
    :aria-selected="isGrid && selectionConfig?.enabled ? (isRowSelected(rowDataArray[0].row) ? 'true' : 'false') : undefined"
    @click="handleRowClick({ row: rowDataArray[0].row, ev: $event })"
    @keydown="handleRowEditKeydown(rowDataArray[0].row, $event)"
    @mouseover="handleCellHover"
  >
    <!-- Regular view -->
    <UILink
      v-if="rowTargets[0]"
      v-bind="toLinkProps"
      :id="rowLinkId"
      :to="rowTargets[0]"
      :aria-label="getRowLinkLabel(rowDataArray[0])"
      data-slot="row-link"
      class="row-link"
      :class="classes.rowLink"
      @click.stop="handleRowClick({ row: rowDataArray[0].row, ev: $event })"
    />
    <div
      v-for="(column, colIdx) in rowDataArray[0].columns"
      :key="column.id"
      data-slot="cell"
      class="td group/cell"
      :style="column.cellStyle"
      :class="[classes.cell, column.cellClass]"
      :data-numeric="column.isNumeric || undefined"
      :data-editable="column.isEditable || undefined"
      :data-editing="!!getCellEdit(rowDataArray[0].row, column.column.field) || undefined"
      :aria-busy="column.saving || undefined"
      :data-cell-selected="(!isFullRowEdit && isSelectedCell(rowDataArray[0].row, column)) || undefined"
      :data-frozen="column.column.field in tableStore.frozenOffsets.value || undefined"
      :data-frozen-edge="column.column.frozen || undefined"
      :tabindex="column.isEditable ? -1 : undefined"
      :data-field="column.column.field"
      :data-key="rowDataArray[0].rowKey"
      :role="hasTableRoles ? cellRole : undefined"
      :aria-colindex="hasTableRoles ? columnIndexByField.get(column.column.field) : undefined"
      :aria-owns="hasTableRoles && rowTargets[0] && colIdx === 0 ? rowLinkId : undefined"
      @click="handleSelectCell(rowDataArray[0], column, $event)"
      @dblclick="handleEditCell(rowDataArray[0], column, $event)"
    >
      <!-- Editing -->
      <template v-if="!!getCellEdit(rowDataArray[0].row, column.column.field)">
        <Component
          :is="column.column._editComponent.component"
          :model-value="getCellEdit(rowDataArray[0].row, column.column.field)?.value"
          v-bind="getEditComponentProps(rowDataArray[0].row, column)"
          :size="isTableBooleanCheckbox(column.column) ? 'sm' : 'xs'"
          class="active-edit-cell grow"
          no-border
          @update:model-value="updateCellEditValue(rowDataArray[0].row, column.column.field, $event)"
          @click.stop
        />
      </template>

      <slot
        v-else
        :name="column.column.field"
        v-bind="getCellSlotProps(rowDataArray[0].row, column)"
      >
        <Component
          :is="column.displayComponent?.component"
          v-if="column.displayComponent"
          v-bind="column.displayComponent?.props"
        />
        <TableDetailToggle
          v-else-if="column.id === '_expandable'"
          :row="rowDataArray[0].row"
          :index
        />
        <Checkbox
          v-else-if="column.id === '_selectable'"
          :aria-label="$t('table.selectRow')"
          :model-value="isRowSelected(rowDataArray[0].row)"
          size="sm"
          :readonly="!rowDataArray[0].isSelectable"
          no-hover-effect
          :ui="{ label: 'text-[0.8125rem]' }"
          @update:model-value="handleSelectToggle(rowDataArray[0].row)"
        />
        <Checkbox
          v-else-if="isBooleanDataType(column.column.dataType)"
          :model-value="column.value === null ? null : parseBool(column.value) === true"
          size="sm"
          :label="column.valueFormatted"
          :readonly="isFullRowEdit || !column.isEditable || !isTableBooleanCheckbox(column.column)"
          tabindex="-1"
          :no-hover-effect="isFullRowEdit || !column.isEditable || !isTableBooleanCheckbox(column.column)"
          :ui="{ label: 'text-[0.8125rem]', box: 'border-solid' }"
          @update:model-value="handleToggleBoolean(rowDataArray[0].row, column)"
          @dblclick.stop
        />
        <UILink
          v-else-if="column.link?.to"
          v-bind="column.link"
          class="link"
          :class="classes.link"
          @click.stop
        >
          {{ column.valueFormatted }}
        </UILink>
        <span
          v-else
          :class="classes.cellInner"
        >
          {{ column.valueFormatted }}
        </span>
      </slot>

      <CopyBtn
        v-if="showCopyBtn && !column.column.noCopyBtn && !column.column.isHelperCol
          && !isEditingRow(rowDataArray[0].row) && !getCellEdit(rowDataArray[0].row, column.column.field)"
        size="sm"
        class="copy-btn"
        :ui="{ base: classes.copyBtn }"
        :model-value="column.valueFormatted"
        no-text
        :transform="handleCopyBtnFormat"
        @click.stop.prevent
      />
    </div>

    <template
      v-for="actions in [getRowActions(rowDataArray[0])]"
      :key="actions.row[rowKey]"
    >
      <div
        v-if="$slots['row-actions'] || isFullRowEdit"
        data-slot="row-actions"
        class="row-actions desktop-row-actions"
        :data-compact="!$slots['row-actions'] || undefined"
        :class="classes.rowActions"
        :data-frozen="freeze?.rowActions || undefined"
        :role="hasTableRoles ? cellRole : undefined"
        :aria-colindex="hasTableRoles ? tableColumns.length + 1 : undefined"
        @click.capture="handleRowActionsClick"
        @click.stop
        @dblclick.stop
      >
        <slot
          name="row-actions"
          v-bind="actions"
        >
          <template v-if="actions.isEditing">
            <Btn
              size="xm"
              class="row-cancel-btn"
              preset="CLOSE"
              icon="i-material-symbols:close-rounded"
              :name="$t('general.cancel')"
              :aria-label="$t('general.cancel')"
              :title="$t('general.cancel')"
              :disabled="actions.isSaving"
              no-uppercase
              no-bold
              @click.stop.prevent="handleCancelEditCell"
            />

            <Btn
              size="xm"
              class="row-save-btn"
              preset="SAVE"
              icon="i-material-symbols:check-rounded"
              :name="$t('general.save')"
              :aria-label="$t('general.save')"
              :title="$t('general.save')"
              :disabled="actions.isSaving"
              :loading="actions.isSaving"
              no-uppercase
              @click.stop.prevent="handleSaveCellEditValue"
            />
          </template>
          <Btn
            v-else-if="actions.canEdit"
            size="xm"
            class="row-edit-btn"
            :data-key="actions.row[rowKey]"
            icon="i-material-symbols:edit-rounded"
            :name="$t('general.edit')"
            :aria-label="$t('general.edit')"
            :title="$t('general.edit')"
            :disabled="actions.disabled"
            no-uppercase
            no-bold
            @click.stop.prevent="actions.edit"
          />
        </slot>
      </div>
    </template>

    <!-- Used for absolutely position info/element -->
    <slot
      name="inner"
      v-bind="getRowInsideSlotProps(rowDataArray[0].row, 'row')"
    />
  </div>
</template>

<style scoped lang="scss">
@use './styles/frozen-edge-shadow' as *;

// Frozen cells and row actions inherit the row's (opaque) background, so they hide the content scrolling underneath
.td[data-frozen] {
  background-color: inherit;
}

.desktop-row-actions {
  flex: 0 0 var(--table-row-actions-width, var(--table-default-row-actions-width));
  width: var(--table-row-actions-width, var(--table-default-row-actions-width));
  margin-left: auto;

  &[data-frozen] {
    position: sticky;
    right: 0;
    z-index: 1;
  }
}

.desktop-row-actions[data-compact] {
  column-gap: 0.125rem;
  padding-inline: 0;
}

[data-scroll-right] .desktop-row-actions[data-frozen] {
  border-left-width: 1px;
  @include frozen-edge-shadow(-1);
}

[data-scroll-left] .td[data-frozen-edge] {
  border-right-width: 1px;
  @include frozen-edge-shadow(1);
}

.tr-split .active-edit-cell[data-slot='checkbox'] {
  flex-grow: 0;
}

[data-view='row'] .active-edit-cell {
  width: 100%;
  min-width: 0;
  --padding: 0 !important;
  --margin: 0 !important;

  &:is([data-slot='input-wrapper']),
  :deep([data-slot='input-wrapper']) {
    padding: 0;
  }

  :deep(.input-wrapper-border) {
    border-color: transparent;
    background-color: transparent;
    box-shadow: none;
  }

  :deep(input[data-slot='control']) {
    width: 100%;
  }

  :deep(.selector-append) {
    padding-inline: 0 2px;
  }
}

[data-view='row'] .td[data-numeric] .active-edit-cell :deep(input[data-slot='control']) {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

[data-view='row'] .td[data-editing]:is(:focus-within, :has(.active-edit-cell[data-state='open'])) {
  outline: 2px solid var(--color-primary-ink);
  outline-offset: -2px;
}

[data-view='row'][data-row-editing],
[data-view='row']:not([data-row-editing]) .td[data-editing] {
  background-color: color-mix(in oklab, var(--color-primary-ink) 5%, var(--color-surface));
}

// Keep the focus outline independent from the save status, including on frozen cells.
.tr[data-save-error] {
  background-color: color-mix(in oklab, var(--color-danger) 9%, var(--color-surface));

  &::before {
    content: '';
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    width: 3px;
    z-index: 2;
    pointer-events: none;
    background-color: var(--color-danger-ink);
  }

  .td[data-editing] {
    background-color: inherit;
  }
}

[data-view='row'] .active-edit-cell[data-slot='checkbox']:focus-visible {
  box-shadow: none;
}

// A hairline instead of the copy button's dotted outline (the copied state keeps its own)
.copy-btn.\!outline-dotted {
  outline-style: solid !important;
  outline-color: color-mix(in srgb, var(--color-line) 60%, transparent) !important;
}

// Whole-row links paint under the cells without changing their pointer layering
.tr[data-row-link] {
  &:has(> .row-link:focus-visible) {
    outline: 2px solid currentColor;
    outline-offset: -2px;
  }

  > .row-link {
    position: absolute;
    inset: 0;
    z-index: 1;
  }

  > .td,
  > .row-actions {
    position: relative;
    z-index: 2;
    pointer-events: none;
  }

  :deep(:is(a, button, input, select, textarea, label, [role='button'], [contenteditable])) {
    pointer-events: auto;
  }

  // The selection checkbox (a `div[role="checkbox"]`); a read-only boolean one leaves the press to the link
  > .td[data-field='_selectable'] :deep([role='checkbox']) {
    pointer-events: auto;
  }
}
</style>
