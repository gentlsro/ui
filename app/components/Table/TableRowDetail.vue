<script setup lang="ts" vapor>
// Types
import type { ITableRowDetailContext } from './types/table-row-detail.type'

// Functions
import { TABLE_DETAIL_FIELD, TABLE_DETAIL_WIDTH } from './functions/table-detail-model'

// Store
import { useTableStore } from './stores/table.store'

// Components
import TableDetailPanel from './TableDetailPanel.vue'

type IProps = {
  row: IItem
  index: number

  /** A closed panel kept mounted (`keepMounted`) */
  hidden?: boolean
}

const props = defineProps<IProps>()

defineSlots<{
  default?: (props: ITableRowDetailContext) => any
  loading?: (props: { row: IItem, mode: 'row' | 'card' }) => any
  error?: (props: { row: IItem, error: unknown, retry: () => void }) => any
}>()

const {
  rowKey,
  classes,
  visibleColumns,
  detailConfig,
  hasDetailToggle,
  hasTableRoles,
  hasRowActionsColumn,
  cellRole,
  gridFirstRowIndex,
  detailOffsetBefore,
} = useTableStore()

const SELECTION_PX = 36
const DETAIL_PX = Number.parseFloat(TABLE_DETAIL_WIDTH)

const key = computed(() => String(get(props.row, rowKey.value)))

// The panel lines up with the first data column, past the helper columns (the cell stays put while the columns
// scroll); the rule runs down from the toggle's centre
const geometry = computed(() => {
  const columns = visibleColumns.value
  const before = columns.some(column => column.field === '_selectable') ? SELECTION_PX : 0
  const hasToggle = columns.some(column => column.field === TABLE_DETAIL_FIELD)

  return {
    '--table-detail-inset': `${before + (hasToggle ? DETAIL_PX : 0) + 8}px`,
    '--table-detail-rule': hasToggle ? `${before + DETAIL_PX / 2}px` : undefined,
  }
})

const colCount = computed(() => visibleColumns.value.length + (hasRowActionsColumn.value ? 1 : 0))

// After its row: the row's own index, the open details before it and its row
const ariaRowIndex = computed(() => gridFirstRowIndex.value + props.index + detailOffsetBefore(props.index) + 1)
</script>

<template>
  <div
    data-slot="detail-row"
    data-kind="detail"
    :data-detail-key="key"
    :class="classes.detailRow"
    :style="geometry"
    :hidden="hidden || undefined"
    :role="hasTableRoles ? 'row' : undefined"
    :aria-rowindex="hasTableRoles && !hidden ? ariaRowIndex : undefined"
  >
    <div
      data-slot="detail-cell"
      :data-key="key"
      :data-width="detailConfig.width === 'content' ? 'content' : undefined"
      :class="classes.detailCell"
      :role="hasTableRoles ? cellRole : undefined"
      :aria-colspan="hasTableRoles ? colCount : undefined"
    >
      <div
        data-slot="detail"
        :data-no-rule="!hasDetailToggle || undefined"
        :class="classes.detail"
      >
        <TableDetailPanel
          :row
          :index
          mode="row"
        >
          <template #default="ctx">
            <slot v-bind="ctx" />
          </template>

          <template
            v-if="$slots.loading"
            #loading="loadingProps"
          >
            <slot
              name="loading"
              v-bind="loadingProps"
            />
          </template>

          <template
            v-if="$slots.error"
            #error="errorProps"
          >
            <slot
              name="error"
              v-bind="errorProps"
            />
          </template>
        </TableDetailPanel>
      </div>
    </div>
  </div>
</template>
