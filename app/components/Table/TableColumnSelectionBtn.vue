<script setup lang="ts" vapor>
import { klona } from 'klona/full'

// Types
import type { IListItem } from '../List/types/list-item.type'

// Models
import type { TableColumn } from './models/table-column.model'

// Functions
import { reorderArray } from './functions/reorder-array'
import { useTableAutoFit } from './composables/useTableAutoFit'

// Store
import { useTableStore } from './stores/table.store'

// Store
const {
  internalColumns,
  visibleColumns: visibleColumnsStore,
  nonHelperColumns,
  onDataFetchQueue,
  emits,
  columnSelectionDialogProps,
  classes,
} = useTableStore()

// Utils
const { fitColumns } = useTableAutoFit()

// Layout
const visibleColumnsLocal = ref([]) as Ref<TableColumn[]>

const interactiveNonHelperColumns = computed(() => {
  return nonHelperColumns.value.filter(col => !col.nonInteractive)
})

const visibleNonHelperColumns = computed(() => {
  return visibleColumnsStore.value.filter(col => !col.isHelperCol)
})

const visibleInteractiveNonHelperColumns = computed(() => {
  return visibleColumnsStore.value.filter(col => !col.isHelperCol && !col.nonInteractive)
})

// Locked columns (not reorderable) are listed above the draggable ones, so
// nothing can be dropped before them
const lockedColumnsLocal = computed(() => {
  return visibleColumnsLocal.value.filter(col => !col.reorderable)
})

const movableColumnsLocal = computed({
  get: () => visibleColumnsLocal.value.filter(col => col.reorderable),
  set: columns => visibleColumnsLocal.value = [...lockedColumnsLocal.value, ...columns],
})

/** The columns without repeated fields, the first of each kept. */
function uniqueByField(columns: TableColumn[]) {
  const seen = new Set<string>()

  return columns.filter(col => {
    if (seen.has(col.field)) {
      return false
    }

    seen.add(col.field)

    return true
  })
}

function initVisibleColumns() {
  // Always visible columns are included even when a saved state hid them
  const columns = uniqueByField([
    ...visibleInteractiveNonHelperColumns.value,
    ...interactiveNonHelperColumns.value.filter(col => col.alwaysVisible),
  ])

  visibleColumnsLocal.value = klona(columns)
}

function isVisible(item: IListItem) {
  const col = visibleColumnsStore.value.find(col => col.field === item.id)

  return !!col
}

function isDisabledFnc(item: IListItem) {
  return item.ref.nonInteractive || item.ref.alwaysVisible
}

function handleApply() {
  // Always visible columns stay visible, whatever the list holds
  const missingAlwaysVisible = interactiveNonHelperColumns.value
    .filter(col => col.alwaysVisible && !visibleColumnsLocal.value.some(c => c.field === col.field))

  if (missingAlwaysVisible.length) {
    visibleColumnsLocal.value = [...visibleColumnsLocal.value, ...klona(missingAlwaysVisible)]
  }

  // Set currenty visible columns to hidden
  visibleInteractiveNonHelperColumns.value.forEach(col => col.hidden = true)

  // Set the visible columns to !hidden
  visibleColumnsLocal.value.forEach(col => {
    const colOriginal = internalColumns.value.find(c => c.field === col.field)

    if (colOriginal) {
      colOriginal.hidden = false
    }
  })

  // Move the columns according to the order in visibleColumnsLocal;
  // locked columns keep their position
  internalColumns.value = reorderArray(
    internalColumns.value,
    visibleColumnsLocal.value,
    { isMovable: col => !col.isHelperCol && col.reorderable, isSameField: (a, b) => a.field === b.field },
  )

  // Adjust the `_internalSort`; a hidden column has no position, so it is
  // saved without one and sorts last when restored
  internalColumns.value.forEach((col, idx) => {
    if (!col.hidden) {
      col._internalSort = idx
    } else if (!col.nonInteractive && !col.isHelperCol) {
      col._internalSort = undefined
    }
  })

  onDataFetchQueue.value.push(fitColumns)
  emits.value.columnSelect({ columns: visibleColumnsLocal.value })
  $hide()
}

function handleSelectMulti(listItems: IListItem[]) {
  const items = listItems
    .map(item => item.ref)
    .filter(item => !item.nonInteractive) as TableColumn[]

  visibleColumnsLocal.value = uniqueByField([...visibleColumnsLocal.value, ...items])
}

function handleDeselectMulti(listItems: IListItem[]) {
  const items = listItems
    .filter(item => !item.ref.nonInteractive && !item.ref.alwaysVisible)
    .map(item => item.id)

  visibleColumnsLocal.value = visibleColumnsLocal.value.filter(col => {
    return !items.includes(col.field)
  })
}

function handleMoveUp(idx: number) {
  movableColumnsLocal.value = moveItem(movableColumnsLocal.value, idx, 0)
}

function handleRemove(idx: number) {
  if (movableColumnsLocal.value[idx]?.alwaysVisible) {
    return
  }

  movableColumnsLocal.value = movableColumnsLocal.value.toSpliced(idx, 1)
}

// Styles
const countClass = 'inline-flex h-5 items-center rounded-md bg-hover px-1.5 text-xs font-medium text-muted tabular-nums'
const actionClass = 'rounded-md font-medium text-muted hover:bg-hover'
const rowBtnClass = 'rounded-md text-faint hover:bg-hover hover:text-ink'
</script>

<template>
  <Btn
    icon="i-lucide:columns-3"
    :aria-label="$t('general.column', 2)"
    class="table-toolbar-btn self-center px-2!"
    :class="[classes.toolbarBtn]"
    no-uppercase
    size="sm"
    data-cy="columns-button"
  >
    <!-- Label -->
    <div class="hidden items-center gap-1 @2xl:flex">
      <span class="text-xs">
        {{ $t('general.column', 2) }}
      </span>

      <span class="text-[0.625rem]">
        ({{ visibleNonHelperColumns.length }}/{{ interactiveNonHelperColumns.length }})
      </span>
    </div>

    <div class="i-lucide:chevron-down hidden size-3.5 shrink-0 opacity-60 max-lg:absolute max-lg:-bottom-1.5 max-lg:left-1/2 max-lg:flex max-lg:-translate-x-1/2" />

    <Dialog
      :ui="{ base: 'h-auto max-h-8/10 min-h-1/2 w-3xl' }"
      dense
      v-bind="columnSelectionDialogProps"
      @before-show="initVisibleColumns"
    >
      <template #title>
        <div class="dialog-title flex grow flex-col gap-1 pt-2 pb-1">
          <h6 class="pr-2">
            {{ $t('table.customizeColumns') }}
          </h6>
        </div>

        <DocumentationBtn
          path="columnSelection"
        />

        <!-- <Btn
          size="sm"
          no-uppercase
          icon="i-carbon:reset"
          :label="$t('table.resetColumnVisibility')"
        /> -->
      </template>

      <Form
        no-edit-controls
        :ui="{
          content: 'static grid grid-cols-2 p-0',
          controls: 'px-4 pt-1',
          submit: 'w-auto',
        }"
        :submit-btn-props="{ noUppercase: true }"
        no-shortcuts
        :label="$t('table.applyColumns')"
        :submit-disabled="!visibleColumnsLocal.length"
        :submit-confirmation="false"
        @submit="handleApply"
      >
        <!-- Left -->
        <div class="columns__left flex flex-col gap-2 overflow-auto border-r border-line/60 px-2">
          <div class="flex flex-col gap-0.5 pt-2 pl-2">
            <div class="flex items-center gap-2">
              <h6 class="text-sm font-semibold">
                {{ $t('table.availableMetrics') }}
              </h6>
              <span :class="countClass">{{ nonHelperColumns.length }}</span>
            </div>
            <span class="text-xs text-subtle">{{ $t('table.selectVisibleColumns') }}</span>
          </div>

          <List
            v-model:selection="visibleColumnsLocal"
            :items="interactiveNonHelperColumns"
            item-key="field"
            item-label="_label"
            :selection-config="{ enabled: true, multi: true, useCheckbox: true }"
            :disabled-fnc="isDisabledFnc"
          >
            <template #above="{ listItems, items }">
              <div class="flex items-center justify-between gap-1 px-2 py-1">
                <span class="text-xs text-subtle">
                  {{ listItems.length }}
                  {{ $t('general.column', 2).toLowerCase() }}
                </span>

                <div class="flex gap-1">
                  <!-- Select visible -->
                  <Btn
                    size="xs"
                    no-uppercase
                    :class="actionClass"
                    :label="listItems.length === items.length
                      ? $t('general.selectAll')
                      : $t('general.selectFiltered')"
                    data-cy="choose-all-columns"
                    @click="handleSelectMulti(listItems as IListItem[])"
                  />

                  <!-- Unselect visible -->
                  <Btn
                    size="xs"
                    no-uppercase
                    class="hover:bg-danger/8! hover:text-danger-ink!"
                    :class="[actionClass]"
                    :label="listItems.length === items.length
                      ? $t('general.clearAll')
                      : $t('general.clearFiltered')"
                    data-cy="choose-none-columns"
                    @click="handleDeselectMulti(listItems as IListItem[])"
                  />
                </div>
              </div>
            </template>

            <template #content="contentProps">
              <ListContent v-bind="contentProps">
                <template #item-row="{ row, index, isLast }">
                  <ListRowItem
                    v-if="!('isGroup' in row)"
                    :index
                    :is-last
                    :disabled-fnc="isDisabledFnc"
                    :item="row"
                  >
                    <template #checkbox="{ isDisabled }">
                      <Checkbox
                        v-if="isDisabled"
                        :model-value="isVisible(row)"
                        :disabled="isDisabled"
                      />
                    </template>
                  </ListRowItem>
                </template>
              </ListContent>
            </template>
          </List>
        </div>

        <!-- Right -->
        <div class="columns__right flex flex-col gap-2 overflow-auto px-2">
          <div class="flex flex-col gap-0.5 pt-2 pl-2">
            <div class="flex items-center gap-2">
              <h6 class="text-sm font-semibold">
                {{ $t('table.columnsSelected') }}
              </h6>
              <span :class="countClass">{{ visibleColumnsLocal.length }}</span>
            </div>
            <span class="text-xs text-subtle">{{ $t('general.dragToReorder') }}</span>
          </div>

          <!-- Locked -->
          <div
            v-if="lockedColumnsLocal.length"
            class="mx-2 flex flex-col border-b border-line/60 pb-1"
          >
            <div
              v-for="col in lockedColumnsLocal"
              :key="col.field"
              class="flex items-center gap-1 py-1.5 pl-2 text-sm leading-5 text-subtle"
              :title="$t('table.lockedColumn')"
            >
              <div class="i-lucide:lock mr-1 size-4 shrink-0" />

              <span class="grow">
                {{ typeof col.label === 'function' ? col.label() : col.label }}
              </span>
            </div>
          </div>

          <List
            v-model:items="movableColumnsLocal"
            item-key="field"
            item-label="_label"
            :search-config="{ enabled: false }"
            :sorting-config="{ enabled: false }"
          >
            <template #content="contentProps">
              <ListContent
                v-bind="contentProps"
                reorderable
                no-hover
              >
                <template #item="{ row, index }">
                  <span class="grow">
                    {{ row.label }}
                  </span>

                  <!-- Move up -->
                  <Btn
                    v-if="index"
                    size="xs"
                    icon="i-lucide:arrow-up-to-line"
                    :aria-label="$t('table.moveToTop')"
                    :class="rowBtnClass"
                    data-cy="arrow-pin-to-top"
                    @click="handleMoveUp(index)"
                  />

                  <!-- Remove (an always visible column stays) -->
                  <Btn
                    v-if="!row.ref.alwaysVisible"
                    icon="i-lucide:x"
                    :aria-label="$t('general.remove')"
                    size="xs"
                    class="hover:bg-danger/10! hover:text-danger-ink!"
                    :class="[rowBtnClass]"
                    data-cy="trash-icon"
                    @click="handleRemove(index)"
                  />
                </template>
              </ListContent>
            </template>
          </List>
        </div>
      </Form>
    </Dialog>
  </Btn>
</template>
