<script setup lang="ts">
import { klona } from 'klona/full'

// Types
import type { IListItem } from '../List/types/list-item.type'

// Models
import { TableColumn } from './models/table-column.model'

// Functions
import { reorderArray } from './functions/reorder-array'
import { useTableAutoFit } from './composables/useTableAutoFit'
import { listKeyboardOptionsKey } from '../List/composables/useListKeyboard'

// Store
import { useTableStore } from './stores/table.store'

type IProps = {
  /**
   * Whether the drawer holding the selection is open: opening starts a new
   * draft from the table's columns
   */
  isOpen: boolean

  /**
   * Replaces the default title
   */
  title?: string
}

type IEmits = {
  (e: 'close'): void
  (e: 'submit'): void
}

const props = defineProps<IProps>()
const emit = defineEmits<IEmits>()

// The drawer is no overlay `$hide()` closes, so Tab in its Lists only moves the
// focus (else it closes the dialog the table is in), and Ctrl/Cmd+Enter only
// applies (else it submits the form the table is in)
provide(listKeyboardOptionsKey, { hideOnTab: false, submitForm: false })

// Store
const {
  internalColumns,
  visibleColumns: visibleColumnsStore,
  nonHelperColumns,
  onDataFetchQueue,
  emits,
} = useTableStore()

// Utils
const { fitColumns } = useTableAutoFit()

// Layout
const rootEl = useTemplateRef<HTMLElement>('rootEl')

/** Below the container breakpoint one pane shows at a time */
const TABS = ['available', 'selected'] as const
const activeTab = ref<typeof TABS[number]>('available')
const tabsId = useId()
const tablistEl = useTemplateRef<HTMLElement>('tablistEl')

// (the panes take turns below 560px, like the `@[560px]` classes)
const { width: rootWidth } = useElementSize(rootEl)
const hasTabs = computed(() => rootWidth.value > 0 && rootWidth.value < 560)

function getTabId(tab: typeof TABS[number]) {
  return `${tabsId}-${tab}-tab`
}

function getPanelId(tab: typeof TABS[number]) {
  return `${tabsId}-${tab}-panel`
}

/** The arrows, Home and End move between the tabs (the active one is the tab stop) */
function handleTabKeydown(event: KeyboardEvent) {
  const index = TABS.indexOf(activeTab.value)
  const nextIndex = ({
    ArrowLeft: index - 1,
    ArrowRight: index + 1,
    Home: 0,
    End: TABS.length - 1,
  } as Record<string, number>)[event.key]

  if (isNil(nextIndex)) {
    return
  }

  event.preventDefault()
  activeTab.value = TABS[(nextIndex + TABS.length) % TABS.length]!
  nextTick(() => tablistEl.value?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus())
}

// Draft ~ the table's columns change only on Apply
const visibleColumnsLocal = ref([]) as Ref<TableColumn[]>
const initialColumnsLocal = ref([]) as Ref<TableColumn[]>
const appliedFields = ref<string[]>([])

const interactiveNonHelperColumns = computed(() => {
  return nonHelperColumns.value.filter(col => !col.nonInteractive)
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

/** Columns shown or hidden, plus the kept ones whose order changed */
const changeCount = computed(() => {
  const applied = appliedFields.value
  const draft = visibleColumnsLocal.value.map(col => col.field)
  const added = draft.filter(field => !applied.includes(field)).length
  const removed = applied.filter(field => !draft.includes(field)).length
  const keptApplied = applied.filter(field => draft.includes(field))
  const moved = draft
    .filter(field => applied.includes(field))
    .filter((field, idx) => keptApplied[idx] !== field)
    .length

  return added + removed + moved
})

const canApply = computed(() => changeCount.value > 0 && visibleColumnsLocal.value.length > 0)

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
  // (that counts as a change, so Apply can restore them)
  const columns = uniqueByField([
    ...visibleInteractiveNonHelperColumns.value,
    ...interactiveNonHelperColumns.value.filter(col => col.alwaysVisible),
  ])

  appliedFields.value = uniqueByField(visibleInteractiveNonHelperColumns.value).map(col => col.field)
  initialColumnsLocal.value = klona(columns)
  visibleColumnsLocal.value = klona(columns)
  activeTab.value = 'available'
}

/** Whether the draft shows the column (for the disabled checkboxes) */
function isVisible(item: IListItem) {
  return visibleColumnsLocal.value.some(col => col.field === item.id)
}

function isDisabledFnc(item: IListItem) {
  return item.ref.nonInteractive || item.ref.alwaysVisible
}

function handleReset() {
  visibleColumnsLocal.value = klona(initialColumnsLocal.value)
}

function handleApply() {
  if (!canApply.value) {
    return
  }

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
  emit('submit')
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

function handleReorder(columns?: IItem[]) {
  if (columns?.every(column => column instanceof TableColumn)) {
    movableColumnsLocal.value = columns
  }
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

// Keyboard
function getSearchInput() {
  return rootEl.value?.querySelector<HTMLInputElement>('[data-slot="search"] input') ?? null
}

function focusSearch() {
  nextTick(() => getSearchInput()?.focus())
}

/**
 * `/` and Ctrl/Cmd+Enter, while no menu or dialog is open above the drawer.
 * Escape goes through the drawer's layer.
 */
function handleGlobalKeydown(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229) {
    return
  }

  if (!props.isOpen || !rootEl.value || hasLayerAbove(rootEl.value)) {
    return
  }

  if (event.key === '/') {
    const tag = (document.activeElement as HTMLElement | null)?.tagName

    if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
      event.preventDefault()
      activeTab.value = 'available'
      focusSearch()
    }

    return
  }

  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && canApply.value) {
    event.preventDefault()
    handleApply()
  }
}

useEventListener(typeof window !== 'undefined' ? window : undefined, 'keydown', handleGlobalKeydown)

// Each opening starts a new draft and puts the focus in the search (the
// content stays mounted while closed)
watch(() => props.isOpen, isOpen => {
  if (isOpen) {
    initVisibleColumns()
    focusSearch()
  }
}, { immediate: true })

defineExpose({ element: rootEl })

// Styles
const countClass = 'inline-flex h-5 items-center rounded-md bg-hover px-1.5 text-xs font-medium text-muted tabular-nums'
const actionClass = 'rounded-md font-medium text-muted hover:bg-hover'
const rowBtnClass = 'rounded-md text-faint hover:bg-hover hover:text-ink'
const tabClass = 'h-7 flex-1 rounded-sm text-xs font-medium transition-colors'
const kbdClass = 'rounded-sm border border-line bg-elevated px-1 font-mono text-[0.625rem]'
</script>

<template>
  <div
    ref="rootEl"
    data-slot="column-selection"
    class="@container relative flex h-full min-h-0 flex-1 flex-col bg-elevated text-sm font-normal text-ink"
  >
    <!-- Header -->
    <header
      data-slot="column-selection-header"
      class="flex shrink-0 items-center gap-2.5 border-b border-line-soft px-4 py-2.5 pr-3"
    >
      <div class="min-w-0">
        <h3 class="truncate text-sm font-semibold leading-tight text-ink">
          {{ title || $t('table.customizeColumns') }}
        </h3>
        <p class="mt-0.5 truncate text-[0.6875rem] text-subtle">
          {{ $t('table.columnsVisible', { visible: visibleColumnsLocal.length, total: interactiveNonHelperColumns.length }) }}
        </p>
      </div>

      <span class="flex-1" />

      <span
        v-if="changeCount > 0"
        data-slot="draft-status"
        class="inline-flex h-5.5 shrink-0 items-center gap-1.5 rounded-full bg-warning/14 px-2 text-[0.6875rem] font-medium text-warning"
      >
        <span
          class="size-1.5 rounded-full bg-warning"
          aria-hidden="true"
        />
        {{ $t('table.unsavedChanges', { count: changeCount }) }}
      </span>

      <DocumentationBtn path="columnSelection" />

      <Btn
        size="xs"
        icon="i-lucide:x size-4.5!"
        class="shrink-0 text-subtle hover:text-ink"
        :aria-label="$t('general.close')"
        :tooltip="{ label: $t('general.close') }"
        data-cy="column-selection-close"
        @click="emit('close')"
      />
    </header>

    <!-- Tabs (below 560px of container width the panes take turns) -->
    <div
      ref="tablistEl"
      role="tablist"
      class="mx-3 mt-2.5 flex shrink-0 gap-1 rounded-custom bg-surface-muted p-0.5 @[560px]:hidden"
      @keydown="handleTabKeydown"
    >
      <button
        :id="getTabId('available')"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'available'"
        :aria-controls="getPanelId('available')"
        :tabindex="activeTab === 'available' ? 0 : -1"
        :class="[tabClass, activeTab === 'available' ? 'bg-elevated text-ink shadow-xs' : 'text-subtle hover:text-ink']"
        @click="activeTab = 'available'"
      >
        {{ $t('table.availableMetrics') }}
      </button>

      <button
        :id="getTabId('selected')"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'selected'"
        :aria-controls="getPanelId('selected')"
        :tabindex="activeTab === 'selected' ? 0 : -1"
        :class="[tabClass, activeTab === 'selected' ? 'bg-elevated text-ink shadow-xs' : 'text-subtle hover:text-ink']"
        @click="activeTab = 'selected'"
      >
        {{ $t('table.columnsSelected') }}
        <span class="ml-0.5 text-[0.6875rem] opacity-70">· {{ visibleColumnsLocal.length }}</span>
      </button>
    </div>

    <!-- Body -->
    <div
      data-slot="column-selection-body"
      class="grid min-h-0 flex-1 grid-cols-1 @[560px]:grid-cols-2"
      :data-tab="activeTab"
    >
      <!-- Available -->
      <section
        :id="getPanelId('available')"
        data-slot="available-columns"
        class="min-h-0 flex-col gap-2 overflow-auto px-2 @[560px]:flex @[560px]:border-r @[560px]:border-line-soft"
        :class="activeTab === 'available' ? 'flex' : 'hidden'"
        :role="hasTabs ? 'tabpanel' : undefined"
        :aria-labelledby="hasTabs ? getTabId('available') : undefined"
        :aria-label="hasTabs ? undefined : $t('table.availableMetrics')"
      >
        <div class="flex flex-col gap-0.5 pt-2 pl-2">
          <div class="flex items-center gap-2">
            <h6 class="text-sm font-semibold">
              {{ $t('table.availableMetrics') }}
            </h6>
            <span :class="countClass">{{ interactiveNonHelperColumns.length }}</span>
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
      </section>

      <!-- Selected -->
      <section
        :id="getPanelId('selected')"
        data-slot="selected-columns"
        class="min-h-0 flex-col gap-2 overflow-auto px-2 @[560px]:flex"
        :class="activeTab === 'selected' ? 'flex' : 'hidden'"
        :role="hasTabs ? 'tabpanel' : undefined"
        :aria-labelledby="hasTabs ? getTabId('selected') : undefined"
        :aria-label="hasTabs ? undefined : $t('table.columnsSelected')"
      >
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
          :items="movableColumnsLocal"
          item-key="field"
          item-label="_label"
          :search-config="{ enabled: false }"
          :sorting-config="{ enabled: false }"
          @update:items="handleReorder"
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
      </section>
    </div>

    <!-- Footer -->
    <footer
      data-slot="column-selection-footer"
      class="flex shrink-0 items-center gap-2 border-t border-line-soft bg-surface-alt/70 px-3 py-2.5"
    >
      <div class="mr-auto hidden flex-wrap items-center gap-2.5 text-[0.6875rem] text-subtle @[560px]:flex">
        <span class="inline-flex items-center gap-1">
          <kbd :class="kbdClass">/</kbd>
          {{ $t('table.searchHint') }}
        </span>
        <span class="inline-flex items-center gap-1">
          <kbd :class="kbdClass">Ctrl+↵</kbd>
          {{ $t('table.applyHint') }}
        </span>
      </div>

      <Btn
        size="sm"
        no-uppercase
        class="mr-auto text-muted hover:text-ink @[560px]:mr-0"
        :disabled="changeCount === 0"
        :label="$t('general.reset')"
        data-cy="column-selection-reset"
        @click="handleReset"
      />

      <Btn
        size="sm"
        outlined
        no-uppercase
        :label="$t('general.cancel')"
        data-cy="column-selection-cancel"
        @click="emit('close')"
      />

      <Btn
        size="sm"
        no-uppercase
        class="bg-primary text-on-primary"
        :disabled="!canApply"
        :label="$t('general.apply')"
        data-cy="column-selection-apply"
        @click="handleApply"
      >
        <span
          v-if="changeCount > 0"
          class="inline-grid h-4.5 min-w-4.5 place-items-center rounded-full bg-on-primary/20 px-1 text-[0.6875rem] font-semibold tabular-nums"
        >
          {{ changeCount }}
        </span>
      </Btn>
    </footer>
  </div>
</template>
