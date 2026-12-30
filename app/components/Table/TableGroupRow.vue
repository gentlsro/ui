<script setup lang="ts">
import { Checkbox } from '#components'

// Types
import type { ITableGroup } from './types/table-group.type'
import type { TableColumn } from './models/table-column.model'

// Functions
import { tableAggregateNames, tableResolveAggregate } from './functions/table-group-aggregate'
import { tableIsNumericColumn } from './functions/table-is-numeric-column'

// Store
import { useTableStore } from './stores/table.store'

// A group row (as gentl-solid's `table-group-row.tsx`): in the row view the row's cell grid, one label cell from the
// first data column up to the first aggregated one, then the aggregates; in the card view a heading line. A click in
// the label cell toggles the group.

type IProps = {
  group: ITableGroup
  /** The line's index among the body's lines */
  index: number
}

const props = defineProps<IProps>()

const { currentLocaleCode } = useLocale()

const {
  classes,
  visibleColumns,
  isCardView,
  hasTableRoles,
  isGrid,
  groupLines,
  groupConfig,
  frozenOffsets,
  hasRowActionsColumn,
  gridFirstRowIndex,
  displayTimeZone,
  detailOffsetBefore,
  getColumnWidth,
  getFrozenStyle,
  isGroupExpanded,
  toggleGroup,
  getGroupCountText,
  getGroupSelection,
  selectGroup,
  selectionConfig,
} = useTableStore()

const isExpanded = computed(() => isGroupExpanded(props.group))
const isTreegrid = computed(() => isGrid.value)
const siblings = computed(() => groupLines.value?.siblings.get(props.group.id))
const countText = computed(() => getGroupCountText(props.group))
const showCount = computed(() => groupConfig.value?.showCount ?? true)
const groupSelection = computed(() => getGroupSelection(props.group))
const selectionValue = computed(() => ({ all: true, some: null, none: false })[groupSelection.value])

const toggleLabel = computed(() => {
  return isExpanded.value
    ? $t('table.collapseGroup', { group: props.group.label })
    : $t('table.expandGroup', { group: props.group.label })
})

function getColumnLabel(column: TableColumn) {
  return column._label ?? (typeof column.label === 'function' ? column.label() : column.label) ?? column.field
}

function translate(key: string, params?: Record<string, unknown>) {
  return params ? $t(key, params) : $t(key)
}

function formatAggregate(column: TableColumn, value: unknown) {
  const aggregate = tableResolveAggregate(column.aggregate!)
  const prefix = props.group.partial ? '≈ ' : ''

  if (value == null) {
    return ''
  }

  if (aggregate.format) {
    return `${prefix}${aggregate.format(value)}`
  }

  const isCount = aggregate.summary === 'COUNT'

  return prefix + formatValue(value, props.group.rows[0] ?? {}, {
    format: isCount ? undefined : column.format,
    dataType: isCount ? 'number' : column.dataType,
    localeIso: currentLocaleCode.value,
    source: { type: 'component', name: 'TableGroupRow' },
    timeZone: displayTimeZone.value,
  })
}

// The row view's cells: helper columns before the label stay empty; the label spans the data columns up to the
// first aggregated one (the first data column always: an aggregate there shows only in the name and in cards)
const layout = computed(() => {
  const columns = visibleColumns.value
  let first = columns.findIndex(column => !column.isHelperCol)

  if (first === -1) {
    first = columns.length
  }

  let end = columns.findIndex((column, idx) => idx > first && !column.isHelperCol && !!column.aggregate)

  if (end === -1) {
    end = columns.length
  }

  const spanned = columns.slice(first, end)

  return {
    before: columns.slice(0, first),
    label: spanned,
    labelWidth: spanned.length ? `calc(${spanned.map(column => getColumnWidth(column)).join(' + ')})` : '0px',
    after: columns.slice(end),
    labelLeft: spanned[0] ? frozenOffsets.value[spanned[0].field] : undefined,
  }
})

const aggregates = computed(() => {
  return visibleColumns.value
    .filter(column => !column.isHelperCol && column.aggregate)
    .map(column => {
      const value = props.group.aggregates[column.field]
      const names = tableAggregateNames(column.aggregate!, { column: getColumnLabel(column), translate })

      return { column, value, text: formatAggregate(column, value), ...names }
    })
})

const aggregateByField = computed(() => new Map(aggregates.value.map(item => [item.column.field, item])))

// The row's full name, so nothing depends on `aria-level`: "2024, Rows: 9, Sum of Salary 1,232,400"
const accessibleName = computed(() => {
  return [
    props.group.label,
    countText.value,
    ...aggregates.value.filter(item => item.text !== '').map(item => `${item.name} ${item.text}`),
  ].join(', ')
})

function handleLabelClick(ev: MouseEvent) {
  const target = ev.target instanceof Element ? ev.target : undefined

  // The toggle handles its own click
  if (target?.closest('button')) {
    return
  }

  toggleGroup(props.group)
}

function handleToggleClick(ev: MouseEvent) {
  ev.stopPropagation()
  toggleGroup(props.group)
}
</script>

<template>
  <!-- Card view: a heading line above the group's cards -->
  <div
    v-if="isCardView"
    data-slot="card-group"
    :class="classes.cardGroup"
    :style="{ '--level': group.level - 1 }"
    :data-level="group.level"
    :data-collapsed="!isExpanded || undefined"
    :data-group-id="group.id"
  >
    <div
      role="heading"
      :aria-level="group.level + 2"
      class="flex min-w-0 items-center gap-1"
    >
      <button
        type="button"
        data-slot="group-toggle"
        :class="classes.groupToggle"
        :aria-expanded="isExpanded ? 'true' : 'false'"
        :aria-label="toggleLabel"
        @click="handleToggleClick"
      >
        <span
          class="icon i-lucide:chevron-right size-4"
          :class="isExpanded && 'rotate-90'"
          aria-hidden="true"
        />
      </button>

      <!-- In place of the name, e.g. a person with their avatar -->
      <slot
        name="label"
        :group
        mode="card"
      >
        <span
          data-slot="group-name"
          :class="classes.groupName"
        >
          {{ group.label }}
        </span>
      </slot>

      <span
        v-if="showCount"
        data-slot="group-count"
        :class="classes.groupCount"
      >
        {{ countText }}
      </span>
    </div>

    <div
      v-if="aggregates.length"
      class="ml-auto flex items-center gap-3"
    >
      <span
        v-for="item in aggregates.filter(aggregate => aggregate.text !== '')"
        :key="item.column.field"
        class="flex items-baseline gap-1 tabular-nums"
      >
        <span class="text-xs text-muted">{{ item.name }}</span>
        <span class="font-semibold">{{ item.text }}</span>
      </span>
    </div>
  </div>

  <!-- Row view: the row's cell grid -->
  <div
    v-else
    v-bind="$attrs"
    data-slot="group-row"
    data-kind="group"
    class="tr group/group"
    :class="classes.groupRow"
    :data-group-id="group.id"
    :data-level="group.level"
    :data-collapsed="!isExpanded || undefined"
    :role="hasTableRoles ? 'row' : undefined"
    :aria-rowindex="hasTableRoles ? gridFirstRowIndex + index + detailOffsetBefore(index) : undefined"
    :aria-level="hasTableRoles && isTreegrid ? group.level : undefined"
    :aria-expanded="hasTableRoles && isTreegrid ? (isExpanded ? 'true' : 'false') : undefined"
    :aria-setsize="hasTableRoles && isTreegrid ? siblings?.size : undefined"
    :aria-posinset="hasTableRoles && isTreegrid ? siblings?.position : undefined"
    :aria-label="hasTableRoles ? accessibleName : undefined"
  >
    <div
      v-for="column in layout.before"
      :key="column.field"
      data-slot="group-cell"
      :class="[classes.groupCell, column.field === '_selectable' && 'justify-center pr-px pl-0']"
      :style="[getFrozenStyle(column), { '--colWidth': getColumnWidth(column) }]"
      :data-frozen="column.field in frozenOffsets || undefined"
      :role="hasTableRoles ? (isGrid ? 'gridcell' : 'cell') : undefined"
    >
      <!-- The group's rows as one tri-state checkbox -->
      <Checkbox
        v-if="column.field === '_selectable' && selectionConfig?.multi && group.rows.length"
        :aria-label="$t('table.selectGroup', { group: group.label })"
        :model-value="selectionValue"
        size="sm"
        no-hover-effect
        @update:model-value="selectGroup(group, groupSelection !== 'all')"
      />
    </div>

    <div
      v-if="layout.label.length"
      data-slot="group-label"
      :class="classes.groupLabel"
      :style="{
        '--colWidth': layout.labelWidth,
        '--table-group-label-left': layout.labelLeft,
      }"
      :role="hasTableRoles ? 'rowheader' : undefined"
      :aria-colspan="hasTableRoles && layout.label.length > 1 ? layout.label.length : undefined"
      :data-group-id="group.id"
      :tabindex="isGrid ? -1 : undefined"
      @click="handleLabelClick"
    >
      <div
        :class="classes.groupLabelInner"
        :style="{ '--level': group.level - 1 }"
      >
        <button
          type="button"
          data-slot="group-toggle"
          :class="classes.groupToggle"
          :aria-expanded="isExpanded ? 'true' : 'false'"
          :aria-label="toggleLabel"
          @click="handleToggleClick"
          @dblclick.stop
        >
          <span
            class="icon i-lucide:chevron-right size-4"
            :class="isExpanded && 'rotate-90'"
            aria-hidden="true"
          />
        </button>

        <!-- In place of the name, e.g. a person with their avatar -->
        <slot
          name="label"
          :group
          mode="row"
        >
          <span
            data-slot="group-name"
            :class="classes.groupName"
          >
            {{ group.label }}
          </span>
        </slot>

        <span
          v-if="showCount"
          data-slot="group-count"
          :class="classes.groupCount"
        >
          {{ countText }}
        </span>
      </div>
    </div>

    <div
      v-for="column in layout.after"
      :key="column.field"
      data-slot="group-cell"
      :class="[classes.groupCell, aggregateByField.get(column.field) && classes.groupAggregate]"
      :style="{ '--colWidth': getColumnWidth(column) }"
      :data-numeric="tableIsNumericColumn(column) || undefined"
      :data-field="column.field"
      :role="hasTableRoles ? (isGrid ? 'gridcell' : 'cell') : undefined"
    >
      <template v-if="aggregateByField.get(column.field)?.text">
        <span class="sr-only">{{ aggregateByField.get(column.field)!.name }}: </span>
        <span
          v-if="groupConfig?.showAggregateLabel && aggregateByField.get(column.field)!.caption"
          :class="classes.groupAggregateCaption"
          aria-hidden="true"
        >
          {{ aggregateByField.get(column.field)!.caption }}
        </span>
        <span class="truncate">{{ aggregateByField.get(column.field)!.text }}</span>
      </template>
    </div>

    <div
      v-if="hasRowActionsColumn"
      data-slot="group-cell"
      :class="[classes.groupCell, classes.rowActions]"
      style="flex: 0 0 var(--table-row-actions-width, var(--table-default-row-actions-width)); margin-left: auto"
      :role="hasTableRoles ? (isGrid ? 'gridcell' : 'cell') : undefined"
    />
  </div>
</template>
