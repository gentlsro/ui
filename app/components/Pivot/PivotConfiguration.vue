<script setup lang="ts" generic="T extends IItem = IItem">
import { klona } from 'klona/full'

// Models
import { PivotItem } from './models/pivot-item.model'

// Functions
import {
  getPivotFilterItems,
  getPivotItemsByMultiUsage,
  getPivotItemsBySingleUsage,
} from './functions/pivot-item-usage'
import {
  normalizePivotMeasureIds,
} from './functions/pivot-measure-id'
import {
  addPivotConfigurationRole,
  getPivotConfigurationValueEntries,
  isPivotConfigurationItemUsed,
  movePivotConfigurationEntry,
  normalizePivotConfigurationUsage,
  removePivotConfigurationRole,
  setPivotConfigurationRoleOrder,
  setPivotConfigurationValueOrder,
  togglePivotConfigurationItem,
} from './functions/pivot-configuration-draft'
import type {
  IPivotConfigurationRole,
  IPivotConfigurationValueEntry,
} from './functions/pivot-configuration-draft'
import {
  getPivotConfigurationChangeCount,
  getPivotDataTypeCategory,
  getPresentPivotDataTypeFilters,
  PIVOT_DATA_TYPE_META,
  splitPivotHighlight,
} from './functions/pivot-configuration-meta'
import type { IPivotDataTypeCategory } from './functions/pivot-configuration-meta'
import {
  addPivotConfigurationField,
  getPivotItemGroupingLabel,
  hasPivotGroupings,
  setPivotGrouping,
} from './functions/pivot-configuration-grouping'
import { getPivotItemKey } from './functions/pivot-grouping'

// Composables
import { usePivotConfigurationDnd } from './composables/usePivotConfigurationDnd'
import type {
  IPivotConfigurationDragSource,
  IPivotConfigurationDrop,
} from './composables/usePivotConfigurationDnd'

// Store
import { usePivotStore } from './stores/pivot.store'

type IProps = {
  isOpen?: boolean
}

type IEmits = {
  submit: []
  close: []
}

const props = defineProps<IProps>()
const emit = defineEmits<IEmits>()

const SUMMARY_OPTIONS = [
  SummaryEnum.SUM,
  SummaryEnum.COUNT,
  SummaryEnum.AVERAGE,
  SummaryEnum.MEDIAN,
] as const

const {
  title,
  sourceData,
  noFilters,
  appliedItems,
  appliedConfig,
  applyConfiguration,
  previewConfiguration,
  discardPreview,
  isPreviewPaused,
  cancelTransform,
  transformError,
  performanceWarning,
} = usePivotStore<T>()

const { currentLocaleCode } = useLocale()

const rootEl = useTemplateRef<HTMLElement>('rootEl')
const searchInputEl = useTemplateRef<HTMLInputElement>('searchInputEl')
const allFieldsEl = useTemplateRef<HTMLElement>('allFieldsEl')
const rowFieldsEl = useTemplateRef<HTMLElement>('rowFieldsEl')
const columnFieldsEl = useTemplateRef<HTMLElement>('columnFieldsEl')
const filterFieldsEl = useTemplateRef<HTMLElement>('filterFieldsEl')
const dataFieldsEl = useTemplateRef<HTMLElement>('dataFieldsEl')

const draftItems = ref([]) as Ref<PivotItem<T>[]>
const draftValuesOnRows = ref(false)
const appliedItemsSnapshot = ref([]) as Ref<PivotItem<T>[]>
const appliedValuesOnRowsSnapshot = ref(false)

const searchQuery = ref('')
const selectedDataType = ref<IPivotDataTypeCategory | 'all'>('all')
const activeTab = ref<'fields' | 'layout'>('layout')
const pickingRole = ref<IPivotConfigurationRole | null>(null)
// The entry whose summaries or groupings are open: a measure id, or a list and an entry key
const expandedEntryId = ref<string | null>(null)

const draftRows = computed(() => getPivotItemsBySingleUsage(draftItems.value, 'row'))
const draftColumns = computed(() => getPivotItemsBySingleUsage(draftItems.value, 'column'))
const draftValues = computed(() => getPivotItemsByMultiUsage(draftItems.value, 'value'))
const draftFilters = computed(() => getPivotFilterItems(draftItems.value))
const draftValueEntries = computed(() => getPivotConfigurationValueEntries(draftItems.value))

const appliedRowFields = computed(() => new Set(getPivotItemsBySingleUsage(appliedItemsSnapshot.value, 'row').map(getPivotItemKey)))
const appliedColumnFields = computed(() => new Set(getPivotItemsBySingleUsage(appliedItemsSnapshot.value, 'column').map(getPivotItemKey)))
const appliedFilterFields = computed(() => new Set(getPivotFilterItems(appliedItemsSnapshot.value).map(getPivotItemKey)))
const appliedValueIds = computed(() => new Set(getPivotConfigurationValueEntries(appliedItemsSnapshot.value).map(entry => entry.id)))

// A field is listed once, however many entries it has in rows and columns
const draftFields = computed(() => draftItems.value.filter((item, index, items) => {
  return items.findIndex(other => other.field === item.field) === index
}))

const presentTypeFilters = computed(() => getPresentPivotDataTypeFilters(draftFields.value))

const filteredDraftItems = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()

  return draftFields.value.filter(item => {
    const matchesType = selectedDataType.value === 'all'
      || getPivotDataTypeCategory(item.dataType) === selectedDataType.value

    if (!matchesType) {
      return false
    }

    if (!query) {
      return true
    }

    return item._label.toLowerCase().includes(query)
  })
})

const usedDraftItems = computed(() => filteredDraftItems.value.filter(isFieldUsed))
const availableDraftItems = computed(() => filteredDraftItems.value.filter(item => !isFieldUsed(item)))

const totalAssignedCount = computed(() => {
  return draftRows.value.length
    + draftColumns.value.length
    + draftValueEntries.value.length
    + draftFilters.value.length
})

const hasMultiMeasure = computed(() => {
  const uniqueFields = new Set(draftValueEntries.value.map(entry => String(entry.item.field)))

  return draftValueEntries.value.length > uniqueFields.size
})

const changeCount = computed(() => getPivotConfigurationChangeCount({
  appliedItems: appliedItemsSnapshot.value,
  draftItems: draftItems.value,
  appliedValuesOnRows: appliedValuesOnRowsSnapshot.value,
  draftValuesOnRows: draftValuesOnRows.value,
}))

const { dragged, dropTarget, isOverRemoveZone, attach: attachDnd, isDragged } = usePivotConfigurationDnd({
  lists: () => [
    allFieldsEl.value,
    rowFieldsEl.value,
    columnFieldsEl.value,
    filterFieldsEl.value,
    dataFieldsEl.value,
  ],
  onDrop: handleDrop,
  onRemove: handleDragRemove,
})

function getFieldEntries(item: PivotItem<T>) {
  return draftItems.value.filter(entry => entry.field === item.field)
}

function isFieldUsed(item: PivotItem<T>) {
  return getFieldEntries(item).some(entry => isPivotConfigurationItemUsed(entry))
}

function isFieldInRole(item: PivotItem<T>, role: Exclude<IPivotConfigurationRole, 'value'>) {
  return getFieldEntries(item).some(entry => entry.usage[role] !== undefined)
}

function clonePivotItem(item: PivotItem<T>) {
  const source = klona(toRaw(item))
  const width = typeof source.width === 'string' ? source.width : '200px'
  const usage = source.usage ?? {}

  // Guard against corrupted non-array slots (e.g. mistaken scalar/date assignment).
  if (usage.value !== undefined && !Array.isArray(usage.value)) {
    delete usage.value
  }

  if (usage.filter !== undefined && !Array.isArray(usage.filter)) {
    delete usage.filter
  }

  // Recreate the class instance so getters/methods (`_label`, width helpers) stay intact.
  // Functions are not cloned by `klona`, so reattach them from the live item.
  const clone = new PivotItem<T>({
    field: source.field,
    label: source.label,
    dataType: source.dataType,
    by: source.by,
    minWidth: source.minWidth,
    resizable: source.resizable,
    usage,
    width,
    format: item.format,
    getDistinctData: item.getDistinctData,
    comparator: source.comparator,
    comparators: source.comparators,
  })

  clone.widthResolved = source.widthResolved || width
  clone._width = source._width

  return clone
}

// From the applied models, not what the Pivot shows: a preview Cancel is still restoring may be on screen
function resetDraftItems() {
  const seeded = appliedItems.value.map(clonePivotItem)
  normalizePivotMeasureIds(seeded)
  normalizePivotConfigurationUsage(seeded)

  draftItems.value = seeded
  draftValuesOnRows.value = !!appliedConfig.value?.valuesOnRows
  appliedItemsSnapshot.value = seeded.map(clonePivotItem)
  appliedValuesOnRowsSnapshot.value = !!appliedConfig.value?.valuesOnRows
  pickingRole.value = null
  expandedEntryId.value = null
}

function handleResetDraft() {
  if (!changeCount.value) {
    return
  }

  draftItems.value = appliedItemsSnapshot.value.map(clonePivotItem)
  draftValuesOnRows.value = appliedValuesOnRowsSnapshot.value
  expandedEntryId.value = null
  normalizeDraftUsage()
}

function setRoleOrder(role: IPivotConfigurationRole, ordered: PivotItem<T>[]) {
  setPivotConfigurationRoleOrder(draftItems.value, role, ordered)
}

function normalizeDraftUsage() {
  normalizePivotConfigurationUsage(draftItems.value)
}

function getRoleLabel(role: IPivotConfigurationRole) {
  switch (role) {
    case 'row':
      return $t('pivot.rowFields')
    case 'column':
      return $t('pivot.columnFields')
    case 'value':
      return $t('pivot.dataFields')
    case 'filter':
      return $t('pivot.filterFields')
  }
}

function getRoleIcon(role: IPivotConfigurationRole) {
  switch (role) {
    case 'row':
      return 'i-material-symbols:view-list'
    case 'column':
      return 'i-material-symbols:view-column'
    case 'value':
      return 'i-material-symbols:functions'
    case 'filter':
      return 'i-lucide:funnel'
  }
}

function getFieldValueCount(item: PivotItem<T>) {
  return getFieldEntries(item).reduce((count, entry) => count + (entry.usage.value?.length ?? 0), 0)
}

function getFieldTypeMeta(item: PivotItem<T>) {
  return PIVOT_DATA_TYPE_META[getPivotDataTypeCategory(item.dataType)]
}

function isRoleEntryNew(role: IPivotConfigurationRole, key: string) {
  switch (role) {
    case 'row':
      return !appliedRowFields.value.has(key)
    case 'column':
      return !appliedColumnFields.value.has(key)
    case 'filter':
      return !appliedFilterFields.value.has(key)
    case 'value':
      return !appliedValueIds.value.has(key)
  }
}

function addItemToRole(
  item: PivotItem<T>,
  role: IPivotConfigurationRole,
  index?: number,
) {
  const targetIndex = index ?? (
    role === 'value'
      ? draftValueEntries.value.length
      : getRoleEntries(role).length
  )

  addPivotConfigurationField({
    items: draftItems.value,
    item,
    role,
    index: targetIndex,
    data: sourceData.value,
  })
}

function removeItemFromRole(item: PivotItem<T>, role: Exclude<IPivotConfigurationRole, 'value'>) {
  removePivotConfigurationRole({ items: draftItems.value, item, role })
  expandedEntryId.value = null
}

function removeValueEntry(entry: IPivotConfigurationValueEntry<T>) {
  removePivotConfigurationRole({
    items: draftItems.value,
    item: entry.item,
    role: 'value',
    measureId: entry.id,
  })
  expandedEntryId.value = null
}

function removeRoleEntry(
  item: PivotItem<T>,
  role: IPivotConfigurationRole,
  measureId?: string,
) {
  removePivotConfigurationRole({ items: draftItems.value, item, role, measureId })
}

function toggleItem(item: PivotItem<T>) {
  if (isFieldUsed(item)) {
    togglePivotConfigurationItem({ items: draftItems.value, item })
    expandedEntryId.value = null

    return
  }

  addItemToRole(item, 'row')
}

function quickToggleRole(item: PivotItem<T>, role: IPivotConfigurationRole) {
  if (role === 'value') {
    addItemToRole(item, 'value')

    return
  }

  if (isFieldInRole(item, role)) {
    getFieldEntries(item).forEach(entry => removeItemFromRole(entry, role))

    return
  }

  addItemToRole(item, role)
}

function handleFieldRowClick(item: PivotItem<T>) {
  if (!pickingRole.value) {
    return
  }

  addItemToRole(item, pickingRole.value)
}

function togglePickRole(role: IPivotConfigurationRole) {
  if (pickingRole.value === role) {
    pickingRole.value = null

    return
  }

  pickingRole.value = role
  activeTab.value = 'fields'
  nextTick(() => searchInputEl.value?.focus())
}

function toggleDataTypeFilter(category: IPivotDataTypeCategory | 'all') {
  selectedDataType.value = selectedDataType.value === category && category !== 'all'
    ? 'all'
    : category
}

function getRoleEntries(role: Exclude<IPivotConfigurationRole, 'value'>) {
  return role === 'row'
    ? draftRows.value
    : role === 'column'
      ? draftColumns.value
      : draftFilters.value
}

/** The field list carries fields, the other lists entry keys */
function findDraggedItem(source: IPivotConfigurationDragSource) {
  return source.list === 'all'
    ? draftFields.value.find(item => String(item.field) === source.field)
    : draftItems.value.find(item => getPivotItemKey(item) === source.field)
}

/**
 * A dragged entry landed at `drop.index` among the target list's other entries: a field from the field list is added
 * (it stays there), an entry from another list moves, an entry in its own list is reordered.
 */
function handleDrop(source: IPivotConfigurationDragSource, drop: IPivotConfigurationDrop) {
  const item = findDraggedItem(source)

  if (!item) {
    return
  }

  if (source.list === drop.list) {
    if (drop.list === 'value') {
      const entries = draftValueEntries.value
      const from = entries.findIndex(entry => entry.id === source.measureId)

      setPivotConfigurationValueOrder(draftItems.value, movePivotConfigurationEntry(entries, from, drop.index))
    } else {
      const entries = getRoleEntries(drop.list)

      setRoleOrder(drop.list, movePivotConfigurationEntry(entries, entries.indexOf(item), drop.index))
    }
  } else {
    // A group moves between rows and columns as it is. Added before it is removed: an unused entry is dropped
    if (source.list === 'row' || source.list === 'column') {
      addPivotConfigurationRole({ items: draftItems.value, item, role: drop.list, index: drop.index })
    } else {
      addItemToRole(item, drop.list, drop.index)
    }

    if (source.list !== 'all') {
      removeRoleEntry(item, source.list, source.measureId)
    }
  }

  normalizeDraftUsage()
}

function handleDragRemove(source: IPivotConfigurationDragSource) {
  if (source.list === 'all') {
    return
  }

  const item = findDraggedItem(source)

  if (!item) {
    return
  }

  const role = source.list

  removeRoleEntry(item, role, source.measureId)
  normalizeDraftUsage()
  expandedEntryId.value = null
}

function handleFieldKeydown(event: KeyboardEvent, item: PivotItem<T>) {
  const key = event.key.toLowerCase()

  if (key === 'enter' || key === ' ') {
    event.preventDefault()

    if (pickingRole.value) {
      addItemToRole(item, pickingRole.value)
    } else {
      toggleItem(item)
    }

    return
  }

  if (key === 'arrowdown' || key === 'arrowup') {
    event.preventDefault()
    const rows = [...(allFieldsEl.value?.querySelectorAll<HTMLElement>('.pivot-configuration__row') ?? [])]
    const current = event.currentTarget as HTMLElement
    const nextIndex = rows.indexOf(current) + (key === 'arrowdown' ? 1 : -1)

    if (rows[nextIndex]) {
      rows[nextIndex].focus()
    } else if (nextIndex < 0) {
      searchInputEl.value?.focus()
    }

    return
  }

  if (!event.altKey && !event.metaKey && !event.ctrlKey) {
    const roleMap: Record<string, IPivotConfigurationRole> = {
      r: 'row',
      c: 'column',
      v: 'value',
      f: 'filter',
    }
    const targetRole = roleMap[key]

    if (targetRole && !(targetRole === 'filter' && noFilters.value)) {
      event.preventDefault()
      quickToggleRole(item, targetRole)
    }
  }
}

function handleSearchKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowDown') {
    const firstRow = allFieldsEl.value?.querySelector<HTMLElement>('.pivot-configuration__row')

    if (firstRow) {
      event.preventDefault()
      firstRow.focus()
    }
  } else if (event.key === 'Enter') {
    const firstItem = usedDraftItems.value[0] ?? availableDraftItems.value[0]

    if (firstItem) {
      event.preventDefault()

      if (pickingRole.value) {
        addItemToRole(firstItem, pickingRole.value)
      } else {
        toggleItem(firstItem)
      }
    }
  }
}

function handleEntryKeydown(
  event: KeyboardEvent,
  role: IPivotConfigurationRole,
  item: PivotItem<T>,
  measureId?: string,
) {
  if (event.target !== event.currentTarget) {
    return
  }

  if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
    event.preventDefault()
    const direction = event.key === 'ArrowUp' ? -1 : 1

    if (role === 'value') {
      const entries = draftValueEntries.value
      const currentIndex = entries.findIndex(entry => entry.id === measureId)
      const targetIndex = Math.max(0, Math.min(currentIndex + direction, entries.length - 1))

      setPivotConfigurationValueOrder(
        draftItems.value,
        movePivotConfigurationEntry(entries, currentIndex, targetIndex),
      )

      return
    }

    const entries = getRoleEntries(role)
    const currentIndex = entries.indexOf(item)
    const targetIndex = Math.max(0, Math.min(currentIndex + direction, entries.length - 1))

    setRoleOrder(role, movePivotConfigurationEntry(entries, currentIndex, targetIndex))

    return
  }

  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault()

    if (role === 'value') {
      const entry = draftValueEntries.value.find(candidate => candidate.id === measureId)

      if (entry) {
        removeValueEntry(entry)
      }
    } else {
      removeItemFromRole(item, role)
    }

    return
  }

  if (event.key === 'Enter' && role === 'value' && measureId) {
    event.preventDefault()
    toggleEntryOptions(measureId)
  } else if (event.key === 'Enter' && (role === 'row' || role === 'column') && hasPivotGroupings(item)) {
    event.preventDefault()
    toggleEntryOptions(getGroupingId(role, item))
  }
}

function toggleEntryOptions(entryId: string) {
  expandedEntryId.value = expandedEntryId.value === entryId ? null : entryId
}

function getGroupingId(role: 'row' | 'column', item: PivotItem<T>) {
  return `${role}:${getPivotItemKey(item)}`
}

function handleGroupingChange(item: PivotItem<T>, by: string) {
  setPivotGrouping(item, by)
  expandedEntryId.value = null
}

function handleSummaryTypeChange(
  entry: IPivotConfigurationValueEntry<T>,
  summaryType: SummaryEnum,
) {
  entry.slot.summaryType = summaryType
  expandedEntryId.value = null
}

function getSummaryType(entry: IPivotConfigurationValueEntry<T>) {
  return entry.slot.summaryType ?? SummaryEnum.SUM
}

function handleToggleValuesOnRowsLabel() {
  if (draftValues.value.length < 2) {
    return
  }

  draftValuesOnRows.value = !draftValuesOnRows.value
}

function handleClose() {
  emit('close')
}

// The Pivot shows the draft as it changes; the models change only on Apply, and closing without it restores them.
// Edits come in bursts (a drop moves several usages), so the preview waits for a short pause
const PREVIEW_DELAY_MS = 150
let previewTimer: ReturnType<typeof setTimeout> | undefined
// While Apply waits (e.g. for its performance warning), a preview would supersede it and dismiss the warning
let isApplying = false

function cancelScheduledPreview() {
  clearTimeout(previewTimer)
  previewTimer = undefined
}

function previewDraft() {
  previewTimer = undefined

  if (!props.isOpen) {
    return
  }

  // A draft back at the applied configuration shows the applied one again
  if (!changeCount.value) {
    void discardPreview()

    return
  }

  void previewConfiguration(getDraftConfiguration())
}

// The draft as the Pivot takes it: cloned (no reactive usage shared with the draft) and normalized
function getDraftConfiguration() {
  const nextItems = draftItems.value.map(clonePivotItem)
  normalizePivotConfigurationUsage(nextItems)

  return {
    items: nextItems,
    config: {
      ...appliedConfig.value,
      valuesOnRows: draftValuesOnRows.value,
    },
  }
}

watch([draftItems, draftValuesOnRows], () => {
  cancelScheduledPreview()

  if (!isApplying) {
    previewTimer = setTimeout(previewDraft, PREVIEW_DELAY_MS)
  }
}, { deep: true })

async function handleSubmit() {
  cancelScheduledPreview()
  isApplying = true

  try {
    if (await applyConfiguration(getDraftConfiguration())) {
      emit('submit')
    }
  } finally {
    isApplying = false
  }
}

function handleGlobalKeydown(event: KeyboardEvent) {
  // Escape and Enter while composing (IME) belong to the composition
  if (event.isComposing || event.keyCode === 229) {
    return
  }

  if (!props.isOpen || performanceWarning.value) {
    return
  }

  if (event.key === 'Escape') {
    if (dragged.value) {
      return
    }

    if (expandedEntryId.value) {
      event.preventDefault()
      event.stopPropagation()
      expandedEntryId.value = null

      return
    }

    if (pickingRole.value) {
      event.preventDefault()
      event.stopPropagation()
      pickingRole.value = null

      return
    }

    event.preventDefault()
    emit('close')

    return
  }

  if (event.key === '/' && document.activeElement !== searchInputEl.value) {
    const tag = (document.activeElement as HTMLElement | null)?.tagName

    if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
      event.preventDefault()
      activeTab.value = 'fields'
      nextTick(() => searchInputEl.value?.focus())
    }

    return
  }

  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && (changeCount.value > 0 || transformError.value)) {
    event.preventDefault()
    void handleSubmit()
  }
}

useEventListener(typeof window !== 'undefined' ? window : undefined, 'keydown', handleGlobalKeydown)

watch(() => props.isOpen, async isOpen => {
  if (!isOpen) {
    cancelScheduledPreview()
    cancelTransform()
    // (after Apply there is no preview left: this only restores a configuration closed without it)
    void discardPreview()
    pickingRole.value = null
    expandedEntryId.value = null

    return
  }

  resetDraftItems()
  searchQuery.value = ''
  selectedDataType.value = 'all'
  await nextTick()
  attachDnd()
})

onMounted(() => {
  resetDraftItems()
  attachDnd()
})

onBeforeUnmount(() => {
  cancelScheduledPreview()
  cancelTransform()
  void discardPreview()
})
</script>

<template>
  <div
    ref="rootEl"
    data-slot="pivot-configuration"
    class="pivot-configuration relative flex h-full min-h-0 flex-1 flex-col bg-elevated text-sm font-normal text-ink"
  >
    <!-- Header -->
    <header
      data-slot="configuration-header"
      class="flex shrink-0 items-center gap-2.5 border-b border-line-soft px-4 py-2.5 pr-3"
    >
      <div class="min-w-0">
        <h3 class="truncate text-sm font-semibold leading-tight text-ink">
          {{ $t('pivot.configurePivot') }}
        </h3>
        <p class="mt-0.5 truncate text-[0.6875rem] text-subtle">
          <template v-if="title">
            {{ title }} ·
          </template>
          {{ $t('pivot.fieldsCount', { count: draftItems.length }) }}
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
        {{ $t('pivot.unsavedChanges', { count: changeCount }) }}
      </span>

      <span
        v-if="isPreviewPaused && changeCount > 0"
        data-slot="preview-paused"
        class="inline-flex h-5.5 shrink-0 items-center gap-1 rounded-full bg-info/12 px-2 text-[0.6875rem] font-medium text-info-ink"
        :title="$t('pivot.previewPausedHint')"
      >
        <span
          class="i-lucide:pause size-3"
          aria-hidden="true"
        />
        {{ $t('pivot.previewPaused') }}
      </span>

      <Btn
        size="xs"
        icon="i-material-symbols:close-rounded size-4.5!"
        class="shrink-0 text-subtle hover:text-ink"
        :aria-label="$t('general.close')"
        :tooltip="{ label: $t('general.close') }"
        @click="handleClose"
      />
    </header>

    <!-- Error banner -->
    <div
      v-if="transformError"
      class="shrink-0 px-3 pt-2.5"
    >
      <Banner
        variant="error"
        outlined
        :label="transformError.message"
      />
    </div>

    <!-- Responsive tabs (shown automatically below 560px container width) -->
    <div
      role="tablist"
      class="pivot-configuration__tabs mx-3 mt-2.5 shrink-0 gap-1 rounded-custom bg-surface-muted p-0.5"
    >
      <button
        type="button"
        role="tab"
        :aria-selected="activeTab === 'fields'"
        class="h-7 flex-1 rounded-sm text-xs font-medium transition-colors"
        :class="activeTab === 'fields' ? 'bg-elevated text-ink shadow-xs' : 'text-subtle hover:text-ink'"
        @click="activeTab = 'fields'"
      >
        {{ $t('pivot.fieldsTab') }}
      </button>

      <button
        type="button"
        role="tab"
        :aria-selected="activeTab === 'layout'"
        class="h-7 flex-1 rounded-sm text-xs font-medium transition-colors"
        :class="activeTab === 'layout' ? 'bg-elevated text-ink shadow-xs' : 'text-subtle hover:text-ink'"
        @click="activeTab = 'layout'"
      >
        {{ $t('pivot.layoutTab') }}
        <span class="ml-0.5 text-[0.6875rem] opacity-70">· {{ totalAssignedCount }}</span>
      </button>
    </div>

    <!-- Body: Two-pane layout -->
    <div
      data-slot="configuration-body"
      class="pivot-configuration__body min-h-0 flex-1"
      :data-tab="activeTab"
    >
      <!-- Left Pane: Fields -->
      <section
        class="pivot-configuration__fields flex min-h-0 flex-col border-r border-line-soft"
        :aria-label="$t('pivot.allFields')"
      >
        <!-- Search -->
        <div class="relative mx-3 mt-2.5 mb-2 shrink-0">
          <div
            class="i-lucide:search pointer-events-none absolute top-2 left-2.5 size-3.5 text-subtle"
            aria-hidden="true"
          />

          <input
            ref="searchInputEl"
            v-model="searchQuery"
            type="text"
            autocomplete="off"
            data-slot="fields-search"
            :placeholder="$t('pivot.searchFields')"
            :aria-label="$t('pivot.searchFields')"
            class="h-7.5 w-full rounded-custom border border-line bg-surface pr-7 pl-7.5 text-xs text-ink outline-none placeholder:text-subtle focus:border-primary focus:ring-2 focus:ring-primary/20"
            @keydown="handleSearchKeydown"
          >

          <button
            v-if="searchQuery"
            type="button"
            class="absolute top-1.25 right-1.25 grid size-5 place-items-center rounded-sm text-subtle hover:bg-hover hover:text-ink"
            :aria-label="$t('general.clear')"
            @click="searchQuery = ''; searchInputEl?.focus()"
          >
            <div
              class="i-material-symbols:close-rounded size-3.5"
              aria-hidden="true"
            />
          </button>

          <kbd
            v-else
            aria-hidden="true"
            class="pointer-events-none absolute top-1.5 right-1.5 rounded-sm border border-line px-1 font-mono text-[0.625rem] leading-4 text-subtle"
          >
            /
          </kbd>
        </div>

        <!-- Single-row icon data-type filter bar -->
        <div
          v-if="presentTypeFilters.length > 1"
          class="mx-3 mb-2 shrink-0"
        >
          <div
            role="group"
            data-slot="data-type-filters"
            :aria-label="$t('pivot.allFields')"
            class="flex flex-nowrap items-center gap-0.5 rounded-custom border border-line-soft bg-surface-muted p-0.5"
          >
            <button
              type="button"
              data-type="all"
              :aria-pressed="selectedDataType === 'all'"
              :title="`${$t('pivot.allTypes')} (${draftItems.length})`"
              class="inline-flex h-6 shrink-0 items-center justify-center rounded-sm px-2 text-[0.6875rem] font-medium transition-colors"
              :class="selectedDataType === 'all' ? 'bg-elevated text-ink shadow-xs' : 'text-subtle hover:bg-hover hover:text-ink'"
              @click="toggleDataTypeFilter('all')"
            >
              {{ $t('pivot.allTypes') }}
            </button>

            <button
              v-for="filter in presentTypeFilters"
              :key="filter.category"
              type="button"
              :data-type="filter.category"
              :aria-pressed="selectedDataType === filter.category"
              :title="`${$t(filter.i18nKey)} (${filter.count})`"
              :aria-label="`${$t(filter.i18nKey)} (${filter.count})`"
              class="inline-flex h-6 min-w-0 flex-1 items-center justify-center gap-0.5 rounded-sm px-1 text-[0.6875rem] font-medium transition-colors"
              :class="selectedDataType === filter.category ? 'bg-elevated text-ink shadow-xs' : 'text-subtle hover:bg-hover hover:text-ink'"
              @click="toggleDataTypeFilter(filter.category)"
            >
              <div
                class="size-3.25 shrink-0"
                :class="[filter.icon, selectedDataType === filter.category ? filter.activeIconClass : undefined]"
                aria-hidden="true"
              />
              <span class="text-[0.625rem] tabular-nums opacity-75">
                {{ filter.count }}
              </span>
            </button>
          </div>
        </div>

        <!-- Pick-mode banner -->
        <div
          v-if="pickingRole"
          data-slot="pick-banner"
          class="mx-3 mb-2 flex shrink-0 items-center gap-1.5 rounded-custom bg-primary/12 px-2 py-1.5 text-[0.6875rem] font-medium text-primary-ink"
        >
          <div
            class="size-3.5 shrink-0"
            :class="getRoleIcon(pickingRole)"
            aria-hidden="true"
          />
          <span class="min-w-0 flex-1 truncate">
            {{ $t('pivot.pickFieldHint', { role: getRoleLabel(pickingRole) }) }}
          </span>
          <button
            type="button"
            class="shrink-0 underline hover:opacity-80"
            @click="pickingRole = null"
          >
            {{ $t('pivot.done') }}
          </button>
        </div>

        <!-- Field list -->
        <div
          ref="allFieldsEl"
          data-role="all"
          class="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-1.5 pb-2.5 transition-colors"
          :class="{ 'bg-danger/5 ring-1 ring-danger/30 ring-inset': isOverRemoveZone }"
        >
          <!-- In use -->
          <template v-if="usedDraftItems.length">
            <div class="flex items-center justify-between px-2 pt-2 pb-1 text-[0.65rem] font-semibold tracking-wider text-subtle uppercase">
              <span>{{ $t('pivot.inUse') }}</span>
              <span class="tabular-nums">{{ usedDraftItems.length }}</span>
            </div>

            <div
              v-for="item in usedDraftItems"
              :key="`used-${String(item.field)}`"
              tabindex="0"
              class="pivot-configuration__item pivot-configuration__row group/row relative flex h-7.5 items-center gap-1.75 rounded-custom px-1.5 pl-2 select-none hover:bg-hover focus-visible:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-primary"
              :class="pickingRole ? 'cursor-copy' : 'cursor-grab'"
              :data-field="String(item.field)"
              @click="handleFieldRowClick(item)"
              @keydown="handleFieldKeydown($event, item)"
            >
              <Checkbox
                :model-value="isFieldUsed(item)"
                :check-value="true"
                :uncheck-value="false"
                size="sm"
                no-hover-effect
                class="pivot-configuration__no-drag shrink-0"
                @click.stop
                @update:model-value="toggleItem(item)"
              />

              <span
                class="grid h-[19px] w-5 shrink-0 place-items-center rounded-sm"
                :class="getFieldTypeMeta(item).badgeClass"
                :title="$t(getFieldTypeMeta(item).i18nKey)"
              >
                <div
                  class="size-3.25"
                  :class="getFieldTypeMeta(item).icon"
                  aria-hidden="true"
                />
              </span>

              <span class="min-w-0 flex-1 truncate text-xs text-ink">
                <template
                  v-for="(seg, idx) in splitPivotHighlight(item._label, searchQuery)"
                  :key="idx"
                >
                  <mark
                    v-if="seg.matched"
                    class="rounded-xs bg-warning/28 text-inherit"
                  >{{ seg.text }}</mark>
                  <template v-else>{{ seg.text }}</template>
                </template>
              </span>

              <!-- Compact active role badges at rest -->
              <span class="pivot-configuration__badges flex shrink-0 items-center gap-0.5">
                <span
                  v-if="isFieldInRole(item, 'row')"
                  class="inline-grid h-4.5 min-w-4.5 place-items-center rounded-sm bg-primary/12 px-1 text-[0.625rem] font-bold text-primary-ink"
                  :title="$t('pivot.rowFields')"
                >R</span>
                <span
                  v-if="isFieldInRole(item, 'column')"
                  class="inline-grid h-4.5 min-w-4.5 place-items-center rounded-sm bg-primary/12 px-1 text-[0.625rem] font-bold text-primary-ink"
                  :title="$t('pivot.columnFields')"
                >C</span>
                <span
                  v-if="getFieldValueCount(item) > 0"
                  class="inline-grid h-4.5 min-w-4.5 place-items-center rounded-sm bg-primary/12 px-1 text-[0.625rem] font-bold text-primary-ink"
                  :title="$t('pivot.dataFields')"
                >Σ{{ getFieldValueCount(item) > 1 ? getFieldValueCount(item) : '' }}</span>
                <span
                  v-if="isFieldInRole(item, 'filter')"
                  class="inline-grid h-4.5 min-w-4.5 place-items-center rounded-sm bg-primary/12 px-1 text-[0.625rem] font-bold text-primary-ink"
                  :title="$t('pivot.filterFields')"
                >F</span>
              </span>

              <!-- Floating quick-assign pill group on hover / focus -->
              <span
                class="pivot-configuration__quick pivot-configuration__no-drag absolute top-1/2 right-1 -translate-y-1/2 items-center pl-3"
                @click.stop
              >
                <span class="flex items-center gap-0.5 rounded-custom border border-line bg-elevated p-0.5 shadow-xs">
                  <button
                    type="button"
                    tabindex="-1"
                    class="grid h-5 w-5.5 place-items-center rounded-sm text-[0.65rem] font-bold transition-colors"
                    :class="isFieldInRole(item, 'row') ? 'bg-primary/14 text-primary-ink' : 'text-subtle hover:bg-hover hover:text-ink'"
                    :title="$t('pivot.toggleInRows')"
                    :aria-label="`${$t('pivot.toggleInRows')}: ${item._label}`"
                    @click="quickToggleRole(item, 'row')"
                  >R</button>
                  <button
                    type="button"
                    tabindex="-1"
                    class="grid h-5 w-5.5 place-items-center rounded-sm text-[0.65rem] font-bold transition-colors"
                    :class="isFieldInRole(item, 'column') ? 'bg-primary/14 text-primary-ink' : 'text-subtle hover:bg-hover hover:text-ink'"
                    :title="$t('pivot.toggleInColumns')"
                    :aria-label="`${$t('pivot.toggleInColumns')}: ${item._label}`"
                    @click="quickToggleRole(item, 'column')"
                  >C</button>
                  <button
                    type="button"
                    tabindex="-1"
                    class="grid h-5 w-5.5 place-items-center rounded-sm text-[0.65rem] font-bold transition-colors"
                    :class="getFieldValueCount(item) > 0 ? 'bg-primary/14 text-primary-ink' : 'text-subtle hover:bg-hover hover:text-ink'"
                    :title="$t('pivot.addAsValue')"
                    :aria-label="`${$t('pivot.addAsValue')}: ${item._label}`"
                    @click="quickToggleRole(item, 'value')"
                  >Σ</button>
                  <button
                    v-if="!noFilters"
                    type="button"
                    tabindex="-1"
                    class="grid h-5 w-5.5 place-items-center rounded-sm text-[0.65rem] font-bold transition-colors"
                    :class="isFieldInRole(item, 'filter') ? 'bg-primary/14 text-primary-ink' : 'text-subtle hover:bg-hover hover:text-ink'"
                    :title="$t('pivot.toggleInFilters')"
                    :aria-label="`${$t('pivot.toggleInFilters')}: ${item._label}`"
                    @click="quickToggleRole(item, 'filter')"
                  >F</button>
                </span>
              </span>
            </div>
          </template>

          <!-- Available -->
          <template v-if="availableDraftItems.length">
            <div class="flex items-center justify-between px-2 pt-2.5 pb-1 text-[0.65rem] font-semibold tracking-wider text-subtle uppercase">
              <span>{{ $t('pivot.available') }}</span>
              <span class="tabular-nums">{{ availableDraftItems.length }}</span>
            </div>

            <div
              v-for="item in availableDraftItems"
              :key="`avail-${String(item.field)}`"
              tabindex="0"
              class="pivot-configuration__item pivot-configuration__row group/row relative flex h-7.5 items-center gap-1.75 rounded-custom px-1.5 pl-2 select-none hover:bg-hover focus-visible:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-primary"
              :class="pickingRole ? 'cursor-copy' : 'cursor-grab'"
              :data-field="String(item.field)"
              @click="handleFieldRowClick(item)"
              @keydown="handleFieldKeydown($event, item)"
            >
              <Checkbox
                :model-value="isFieldUsed(item)"
                :check-value="true"
                :uncheck-value="false"
                size="sm"
                no-hover-effect
                class="pivot-configuration__no-drag shrink-0"
                @click.stop
                @update:model-value="toggleItem(item)"
              />

              <span
                class="grid h-[19px] w-5 shrink-0 place-items-center rounded-sm"
                :class="getFieldTypeMeta(item).badgeClass"
                :title="$t(getFieldTypeMeta(item).i18nKey)"
              >
                <div
                  class="size-3.25"
                  :class="getFieldTypeMeta(item).icon"
                  aria-hidden="true"
                />
              </span>

              <span class="min-w-0 flex-1 truncate text-xs text-ink">
                <template
                  v-for="(seg, idx) in splitPivotHighlight(item._label, searchQuery)"
                  :key="idx"
                >
                  <mark
                    v-if="seg.matched"
                    class="rounded-xs bg-warning/28 text-inherit"
                  >{{ seg.text }}</mark>
                  <template v-else>{{ seg.text }}</template>
                </template>
              </span>

              <span
                class="pivot-configuration__quick pivot-configuration__no-drag absolute top-1/2 right-1 -translate-y-1/2 items-center pl-3"
                @click.stop
              >
                <span class="flex items-center gap-0.5 rounded-custom border border-line bg-elevated p-0.5 shadow-xs">
                  <button
                    type="button"
                    tabindex="-1"
                    class="grid h-5 w-5.5 place-items-center rounded-sm text-[0.65rem] font-bold text-subtle transition-colors hover:bg-hover hover:text-ink"
                    :title="$t('pivot.toggleInRows')"
                    :aria-label="`${$t('pivot.toggleInRows')}: ${item._label}`"
                    @click="quickToggleRole(item, 'row')"
                  >R</button>
                  <button
                    type="button"
                    tabindex="-1"
                    class="grid h-5 w-5.5 place-items-center rounded-sm text-[0.65rem] font-bold text-subtle transition-colors hover:bg-hover hover:text-ink"
                    :title="$t('pivot.toggleInColumns')"
                    :aria-label="`${$t('pivot.toggleInColumns')}: ${item._label}`"
                    @click="quickToggleRole(item, 'column')"
                  >C</button>
                  <button
                    type="button"
                    tabindex="-1"
                    class="grid h-5 w-5.5 place-items-center rounded-sm text-[0.65rem] font-bold text-subtle transition-colors hover:bg-hover hover:text-ink"
                    :title="$t('pivot.addAsValue')"
                    :aria-label="`${$t('pivot.addAsValue')}: ${item._label}`"
                    @click="quickToggleRole(item, 'value')"
                  >Σ</button>
                  <button
                    v-if="!noFilters"
                    type="button"
                    tabindex="-1"
                    class="grid h-5 w-5.5 place-items-center rounded-sm text-[0.65rem] font-bold text-subtle transition-colors hover:bg-hover hover:text-ink"
                    :title="$t('pivot.toggleInFilters')"
                    :aria-label="`${$t('pivot.toggleInFilters')}: ${item._label}`"
                    @click="quickToggleRole(item, 'filter')"
                  >F</button>
                </span>
              </span>
            </div>
          </template>

          <!-- Empty filter match -->
          <div
            v-if="!filteredDraftItems.length"
            class="mx-1.5 mt-3 grid h-10 place-items-center rounded-custom border border-dashed border-line text-xs text-subtle"
          >
            {{ $t('pivot.noMatchingFields') }}
          </div>
        </div>
      </section>

      <!-- Right Pane: Role Zones -->
      <section
        class="pivot-configuration__roles flex min-h-0 flex-col gap-2.5 overflow-y-auto p-3"
        :aria-label="$t('pivot.layout')"
      >
        <!-- Rows zone -->
        <div
          data-zone="row"
          class="rounded-custom border bg-surface-alt/70 transition-colors"
          :class="dropTarget?.list === 'row' || pickingRole === 'row' ? 'border-primary/60 bg-primary/4 ring-2 ring-primary/15' : 'border-line-soft'"
        >
          <header class="flex h-8.5 items-center gap-1.75 px-2.5 pr-1.5">
            <div
              class="i-material-symbols:view-list size-3.75 shrink-0 text-subtle"
              aria-hidden="true"
            />
            <span class="text-xs font-semibold text-ink">{{ $t('pivot.rowFields') }}</span>
            <span class="text-[0.6875rem] tabular-nums text-subtle">{{ draftRows.length }}</span>
            <span class="flex-1" />
            <Btn
              size="xs"
              icon="i-material-symbols:add-rounded size-4!"
              class="size-6! p-0! text-subtle hover:text-ink"
              :class="{ 'bg-primary/14 text-primary-ink!': pickingRole === 'row' }"
              :aria-label="$t('pivot.addFieldToRole', { role: $t('pivot.rowFields') })"
              :tooltip="{ label: $t('pivot.addFieldToRole', { role: $t('pivot.rowFields') }) }"
              @click="togglePickRole('row')"
            />
          </header>

          <div
            ref="rowFieldsEl"
            data-role="row"
            class="relative flex min-h-10 max-h-44 flex-col gap-1 overflow-x-hidden overflow-y-auto px-1.5 pb-1.5"
          >
            <div
              v-if="dropTarget?.list === 'row'"
              class="pivot-configuration__drop-line pointer-events-none absolute inset-x-2 z-2 h-0.5 rounded-full bg-primary"
              :style="{ top: `${dropTarget.line}px` }"
            />

            <template
              v-for="item in draftRows"
              :key="`row-${getPivotItemKey(item)}`"
            >
              <div
                tabindex="0"
                data-role="row"
                :data-field="getPivotItemKey(item)"
                class="pivot-configuration__item group/item relative flex min-h-7.5 shrink-0 cursor-grab touch-none items-center gap-1.5 rounded-custom border border-line-soft bg-elevated px-1 py-0.5 pl-0.5 shadow-2xs transition-colors select-none hover:border-line focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-primary"
                :class="{ 'opacity-40': isDragged('row', getPivotItemKey(item)) }"
                @keydown="handleEntryKeydown($event, 'row', item)"
              >
                <span
                  v-if="isRoleEntryNew('row', getPivotItemKey(item))"
                  class="absolute top-1.5 bottom-1.5 -left-px w-0.5 rounded-full bg-warning"
                  aria-hidden="true"
                />

                <div
                  class="i-material-symbols:drag-indicator size-3.5 shrink-0 text-subtle/60"
                  aria-hidden="true"
                />

                <span
                  class="grid h-4.5 w-4.5 shrink-0 place-items-center rounded-sm"
                  :class="getFieldTypeMeta(item).badgeClass"
                >
                  <div
                    class="size-3"
                    :class="getFieldTypeMeta(item).icon"
                    aria-hidden="true"
                  />
                </span>

                <span class="min-w-0 flex-1 truncate text-xs text-ink">
                  {{ item._label }}
                </span>

                <button
                  v-if="hasPivotGroupings(item)"
                  type="button"
                  data-slot="grouping-trigger"
                  :aria-expanded="expandedEntryId === getGroupingId('row', item)"
                  :aria-label="`${$t('pivot.groupingFor', { field: item._label })}: ${getPivotItemGroupingLabel(item, currentLocaleCode)}`"
                  class="pivot-configuration__no-drag inline-flex h-5.5 shrink-0 items-center gap-0.5 rounded-sm bg-primary/12 px-1.5 pr-1 text-[0.6875rem] font-semibold text-primary-ink transition-colors hover:bg-primary/20"
                  @click="toggleEntryOptions(getGroupingId('row', item))"
                >
                  <span>{{ getPivotItemGroupingLabel(item, currentLocaleCode) }}</span>
                  <div
                    class="i-lucide:chevron-down size-3 transition-transform"
                    :class="{ 'rotate-180': expandedEntryId === getGroupingId('row', item) }"
                    aria-hidden="true"
                  />
                </button>

                <button
                  type="button"
                  class="pivot-configuration__no-drag grid size-5.5 shrink-0 place-items-center rounded-sm text-subtle/60 transition-colors group-hover/item:text-subtle hover:bg-danger/12 hover:text-danger focus-visible:text-ink"
                  :aria-label="$t('pivot.removeField', { field: item._label })"
                  :title="$t('pivot.removeField', { field: item._label })"
                  @click="removeItemFromRole(item, 'row')"
                >
                  <div
                    class="i-material-symbols:close-rounded size-3.5"
                    aria-hidden="true"
                  />
                </button>
              </div>

              <PivotConfigurationGrouping
                v-if="expandedEntryId === getGroupingId('row', item)"
                :item
                :items="draftItems"
                @change="handleGroupingChange(item, $event)"
              />
            </template>

            <div
              v-if="!draftRows.length"
              class="grid h-8.5 place-items-center rounded-custom border border-dashed border-line text-[0.6875rem] text-subtle"
            >
              {{ $t('pivot.emptyRows') }}
            </div>
          </div>
        </div>

        <!-- Columns zone -->
        <div
          data-zone="column"
          class="rounded-custom border bg-surface-alt/70 transition-colors"
          :class="dropTarget?.list === 'column' || pickingRole === 'column' ? 'border-primary/60 bg-primary/4 ring-2 ring-primary/15' : 'border-line-soft'"
        >
          <header class="flex h-8.5 items-center gap-1.75 px-2.5 pr-1.5">
            <div
              class="i-material-symbols:view-column size-3.75 shrink-0 text-subtle"
              aria-hidden="true"
            />
            <span class="text-xs font-semibold text-ink">{{ $t('pivot.columnFields') }}</span>
            <span class="text-[0.6875rem] tabular-nums text-subtle">{{ draftColumns.length }}</span>
            <span class="flex-1" />
            <Btn
              size="xs"
              icon="i-material-symbols:add-rounded size-4!"
              class="size-6! p-0! text-subtle hover:text-ink"
              :class="{ 'bg-primary/14 text-primary-ink!': pickingRole === 'column' }"
              :aria-label="$t('pivot.addFieldToRole', { role: $t('pivot.columnFields') })"
              :tooltip="{ label: $t('pivot.addFieldToRole', { role: $t('pivot.columnFields') }) }"
              @click="togglePickRole('column')"
            />
          </header>

          <div
            ref="columnFieldsEl"
            data-role="column"
            class="relative flex min-h-10 max-h-44 flex-col gap-1 overflow-x-hidden overflow-y-auto px-1.5 pb-1.5"
          >
            <div
              v-if="dropTarget?.list === 'column'"
              class="pivot-configuration__drop-line pointer-events-none absolute inset-x-2 z-2 h-0.5 rounded-full bg-primary"
              :style="{ top: `${dropTarget.line}px` }"
            />

            <template
              v-for="item in draftColumns"
              :key="`column-${getPivotItemKey(item)}`"
            >
              <div
                tabindex="0"
                data-role="column"
                :data-field="getPivotItemKey(item)"
                class="pivot-configuration__item group/item relative flex min-h-7.5 shrink-0 cursor-grab touch-none items-center gap-1.5 rounded-custom border border-line-soft bg-elevated px-1 py-0.5 pl-0.5 shadow-2xs transition-colors select-none hover:border-line focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-primary"
                :class="{ 'opacity-40': isDragged('column', getPivotItemKey(item)) }"
                @keydown="handleEntryKeydown($event, 'column', item)"
              >
                <span
                  v-if="isRoleEntryNew('column', getPivotItemKey(item))"
                  class="absolute top-1.5 bottom-1.5 -left-px w-0.5 rounded-full bg-warning"
                  aria-hidden="true"
                />

                <div
                  class="i-material-symbols:drag-indicator size-3.5 shrink-0 text-subtle/60"
                  aria-hidden="true"
                />

                <span
                  class="grid h-4.5 w-4.5 shrink-0 place-items-center rounded-sm"
                  :class="getFieldTypeMeta(item).badgeClass"
                >
                  <div
                    class="size-3"
                    :class="getFieldTypeMeta(item).icon"
                    aria-hidden="true"
                  />
                </span>

                <span class="min-w-0 flex-1 truncate text-xs text-ink">
                  {{ item._label }}
                </span>

                <button
                  v-if="hasPivotGroupings(item)"
                  type="button"
                  data-slot="grouping-trigger"
                  :aria-expanded="expandedEntryId === getGroupingId('column', item)"
                  :aria-label="`${$t('pivot.groupingFor', { field: item._label })}: ${getPivotItemGroupingLabel(item, currentLocaleCode)}`"
                  class="pivot-configuration__no-drag inline-flex h-5.5 shrink-0 items-center gap-0.5 rounded-sm bg-primary/12 px-1.5 pr-1 text-[0.6875rem] font-semibold text-primary-ink transition-colors hover:bg-primary/20"
                  @click="toggleEntryOptions(getGroupingId('column', item))"
                >
                  <span>{{ getPivotItemGroupingLabel(item, currentLocaleCode) }}</span>
                  <div
                    class="i-lucide:chevron-down size-3 transition-transform"
                    :class="{ 'rotate-180': expandedEntryId === getGroupingId('column', item) }"
                    aria-hidden="true"
                  />
                </button>

                <button
                  type="button"
                  class="pivot-configuration__no-drag grid size-5.5 shrink-0 place-items-center rounded-sm text-subtle/60 transition-colors group-hover/item:text-subtle hover:bg-danger/12 hover:text-danger focus-visible:text-ink"
                  :aria-label="$t('pivot.removeField', { field: item._label })"
                  :title="$t('pivot.removeField', { field: item._label })"
                  @click="removeItemFromRole(item, 'column')"
                >
                  <div
                    class="i-material-symbols:close-rounded size-3.5"
                    aria-hidden="true"
                  />
                </button>
              </div>

              <PivotConfigurationGrouping
                v-if="expandedEntryId === getGroupingId('column', item)"
                :item
                :items="draftItems"
                @change="handleGroupingChange(item, $event)"
              />
            </template>

            <div
              v-if="!draftColumns.length"
              class="grid h-8.5 place-items-center rounded-custom border border-dashed border-line text-[0.6875rem] text-subtle"
            >
              {{ $t('pivot.emptyColumns') }}
            </div>
          </div>
        </div>

        <!-- Values zone -->
        <div
          data-zone="value"
          class="rounded-custom border bg-surface-alt/70 transition-colors"
          :class="dropTarget?.list === 'value' || pickingRole === 'value' ? 'border-primary/60 bg-primary/4 ring-2 ring-primary/15' : 'border-line-soft'"
        >
          <header class="flex h-8.5 items-center gap-1.75 px-2.5 pr-1.5">
            <div
              class="i-material-symbols:functions size-3.75 shrink-0 text-subtle"
              aria-hidden="true"
            />
            <span class="text-xs font-semibold text-ink">{{ $t('pivot.dataFields') }}</span>
            <span class="text-[0.6875rem] tabular-nums text-subtle">{{ draftValueEntries.length }}</span>
            <span class="flex-1" />
            <span
              v-if="hasMultiMeasure"
              class="mr-1 text-[0.6875rem] text-subtle"
            >
              {{ $t('pivot.multiMeasure') }}
            </span>
            <Btn
              size="xs"
              icon="i-material-symbols:add-rounded size-4!"
              class="size-6! p-0! text-subtle hover:text-ink"
              :class="{ 'bg-primary/14 text-primary-ink!': pickingRole === 'value' }"
              :aria-label="$t('pivot.addFieldToRole', { role: $t('pivot.dataFields') })"
              :tooltip="{ label: $t('pivot.addFieldToRole', { role: $t('pivot.dataFields') }) }"
              @click="togglePickRole('value')"
            />
          </header>

          <div
            ref="dataFieldsEl"
            data-role="value"
            class="relative flex min-h-10 max-h-52 flex-col gap-1 overflow-x-hidden overflow-y-auto px-1.5 pb-1.5"
          >
            <div
              v-if="dropTarget?.list === 'value'"
              class="pivot-configuration__drop-line pointer-events-none absolute inset-x-2 z-2 h-0.5 rounded-full bg-primary"
              :style="{ top: `${dropTarget.line}px` }"
            />

            <template
              v-for="entry in draftValueEntries"
              :key="entry.id"
            >
              <div
                tabindex="0"
                data-role="value"
                :data-field="getPivotItemKey(entry.item)"
                :data-measure-id="entry.id"
                class="pivot-configuration__item group/item relative flex min-h-7.5 shrink-0 cursor-grab touch-none items-center gap-1.5 rounded-custom border border-line-soft bg-elevated px-1 py-0.5 pl-0.5 shadow-2xs transition-colors select-none hover:border-line focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-primary"
                :class="{ 'opacity-40': isDragged('value', entry.id) }"
                @keydown="handleEntryKeydown($event, 'value', entry.item, entry.id)"
              >
                <span
                  v-if="isRoleEntryNew('value', entry.id)"
                  class="absolute top-1.5 bottom-1.5 -left-px w-0.5 rounded-full bg-warning"
                  aria-hidden="true"
                />

                <div
                  class="i-material-symbols:drag-indicator size-3.5 shrink-0 text-subtle/60"
                  aria-hidden="true"
                />

                <span
                  class="grid h-4.5 w-4.5 shrink-0 place-items-center rounded-sm"
                  :class="getFieldTypeMeta(entry.item).badgeClass"
                >
                  <div
                    class="size-3"
                    :class="getFieldTypeMeta(entry.item).icon"
                    aria-hidden="true"
                  />
                </span>

                <span class="min-w-0 flex-1 truncate text-xs text-ink">
                  {{ entry.item._label }}
                </span>

                <button
                  type="button"
                  data-slot="measure-summary-trigger"
                  :aria-expanded="expandedEntryId === entry.id"
                  :aria-label="`${$t('pivot.aggregationFor', { field: entry.item._label })}: ${$t(`summary.${getSummaryType(entry)}`)}`"
                  class="pivot-configuration__no-drag inline-flex h-5.5 shrink-0 items-center gap-0.5 rounded-sm bg-primary/12 px-1.5 pr-1 text-[0.6875rem] font-semibold text-primary-ink transition-colors hover:bg-primary/20"
                  @click="toggleEntryOptions(entry.id)"
                >
                  <span>{{ $t(`summary.${getSummaryType(entry)}`) }}</span>
                  <div
                    class="i-lucide:chevron-down size-3 transition-transform"
                    :class="{ 'rotate-180': expandedEntryId === entry.id }"
                    aria-hidden="true"
                  />
                </button>

                <button
                  type="button"
                  class="pivot-configuration__no-drag grid size-5.5 shrink-0 place-items-center rounded-sm text-subtle/60 transition-colors group-hover/item:text-subtle hover:bg-danger/12 hover:text-danger focus-visible:text-ink"
                  :aria-label="$t('pivot.removeMeasure', { field: entry.item._label })"
                  :title="$t('pivot.removeMeasure', { field: entry.item._label })"
                  @click="removeValueEntry(entry)"
                >
                  <div
                    class="i-material-symbols:close-rounded size-3.5"
                    aria-hidden="true"
                  />
                </button>
              </div>

              <!-- Inline segmented aggregation picker -->
              <div
                v-if="expandedEntryId === entry.id"
                role="radiogroup"
                data-slot="measure-summary-options"
                :aria-label="$t('pivot.aggregationFor', { field: entry.item._label })"
                class="pivot-configuration__no-drag ml-5 flex shrink-0 gap-0.5 rounded-custom bg-surface-muted p-0.5"
              >
                <button
                  v-for="summaryType in SUMMARY_OPTIONS"
                  :key="summaryType"
                  type="button"
                  role="radio"
                  :aria-checked="getSummaryType(entry) === summaryType"
                  class="h-6 flex-1 rounded-sm px-1 text-[0.6875rem] font-medium transition-colors"
                  :class="getSummaryType(entry) === summaryType ? 'bg-elevated text-ink shadow-xs' : 'text-subtle hover:text-ink'"
                  @click="handleSummaryTypeChange(entry, summaryType)"
                >
                  {{ $t(`summary.${summaryType}`) }}
                </button>
              </div>
            </template>

            <div
              v-if="!draftValueEntries.length"
              class="grid h-8.5 place-items-center rounded-custom border border-dashed border-line text-[0.6875rem] text-subtle"
            >
              {{ $t('pivot.emptyValues') }}
            </div>
          </div>

          <!-- Show values on rows -->
          <div class="flex items-center gap-2.5 border-t border-line-soft px-2.5 py-2">
            <div
              class="min-w-0 flex-1 select-none"
              :class="draftValues.length >= 2 ? 'cursor-pointer' : 'opacity-60'"
              @click="handleToggleValuesOnRowsLabel"
            >
              <div class="text-xs font-medium text-ink">
                {{ $t('pivot.valuesOnRows') }}
              </div>
              <div class="text-[0.6875rem] leading-snug text-subtle">
                {{ draftValues.length < 2 ? $t('pivot.valuesOnRowsNeedsTwo') : $t('pivot.valuesOnRowsHint') }}
              </div>
            </div>

            <Toggle
              v-model="draftValuesOnRows"
              size="sm"
              no-hover-effect
              :disabled="draftValues.length < 2"
              :aria-label="$t('pivot.valuesOnRows')"
              class="pivot-configuration__no-drag shrink-0"
            />
          </div>
        </div>

        <!-- Filters zone -->
        <div
          v-if="!noFilters"
          data-zone="filter"
          class="rounded-custom border bg-surface-alt/70 transition-colors"
          :class="dropTarget?.list === 'filter' || pickingRole === 'filter' ? 'border-primary/60 bg-primary/4 ring-2 ring-primary/15' : 'border-line-soft'"
        >
          <header class="flex h-8.5 items-center gap-1.75 px-2.5 pr-1.5">
            <div
              class="i-lucide:funnel size-3.75 shrink-0 text-subtle"
              aria-hidden="true"
            />
            <span class="text-xs font-semibold text-ink">{{ $t('pivot.filterFields') }}</span>
            <span class="text-[0.6875rem] tabular-nums text-subtle">{{ draftFilters.length }}</span>
            <span class="flex-1" />
            <Btn
              size="xs"
              icon="i-material-symbols:add-rounded size-4!"
              class="size-6! p-0! text-subtle hover:text-ink"
              :class="{ 'bg-primary/14 text-primary-ink!': pickingRole === 'filter' }"
              :aria-label="$t('pivot.addFieldToRole', { role: $t('pivot.filterFields') })"
              :tooltip="{ label: $t('pivot.addFieldToRole', { role: $t('pivot.filterFields') }) }"
              @click="togglePickRole('filter')"
            />
          </header>

          <div
            ref="filterFieldsEl"
            data-role="filter"
            class="relative flex min-h-10 max-h-44 flex-col gap-1 overflow-x-hidden overflow-y-auto px-1.5 pb-1.5"
          >
            <div
              v-if="dropTarget?.list === 'filter'"
              class="pivot-configuration__drop-line pointer-events-none absolute inset-x-2 z-2 h-0.5 rounded-full bg-primary"
              :style="{ top: `${dropTarget.line}px` }"
            />

            <div
              v-for="item in draftFilters"
              :key="`filter-${getPivotItemKey(item)}`"
              tabindex="0"
              data-role="filter"
              :data-field="getPivotItemKey(item)"
              class="pivot-configuration__item group/item relative flex min-h-7.5 shrink-0 cursor-grab touch-none items-center gap-1.5 rounded-custom border border-line-soft bg-elevated px-1 py-0.5 pl-0.5 shadow-2xs transition-colors select-none hover:border-line focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-primary"
              :class="{ 'opacity-40': isDragged('filter', getPivotItemKey(item)) }"
              @keydown="handleEntryKeydown($event, 'filter', item)"
            >
              <span
                v-if="isRoleEntryNew('filter', getPivotItemKey(item))"
                class="absolute top-1.5 bottom-1.5 -left-px w-0.5 rounded-full bg-warning"
                aria-hidden="true"
              />

              <div
                class="i-material-symbols:drag-indicator size-3.5 shrink-0 text-subtle/60"
                aria-hidden="true"
              />

              <span
                class="grid h-4.5 w-4.5 shrink-0 place-items-center rounded-sm"
                :class="getFieldTypeMeta(item).badgeClass"
              >
                <div
                  class="size-3"
                  :class="getFieldTypeMeta(item).icon"
                  aria-hidden="true"
                />
              </span>

              <span class="min-w-0 flex-1 truncate text-xs text-ink">
                {{ item._label }}
              </span>

              <button
                type="button"
                class="pivot-configuration__no-drag grid size-5.5 shrink-0 place-items-center rounded-sm text-subtle/60 transition-colors group-hover/item:text-subtle hover:bg-danger/12 hover:text-danger focus-visible:text-ink"
                :aria-label="$t('pivot.removeField', { field: item._label })"
                :title="$t('pivot.removeField', { field: item._label })"
                @click="removeItemFromRole(item, 'filter')"
              >
                <div
                  class="i-material-symbols:close-rounded size-3.5"
                  aria-hidden="true"
                />
              </button>
            </div>

            <div
              v-if="!draftFilters.length"
              class="grid h-8.5 place-items-center rounded-custom border border-dashed border-line text-[0.6875rem] text-subtle"
            >
              {{ $t('pivot.emptyFilters') }}
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- Footer -->
    <footer
      data-slot="configuration-footer"
      class="flex shrink-0 items-center gap-2 border-t border-line-soft bg-surface-alt/70 px-3 py-2.5"
    >
      <div class="pivot-configuration__hints mr-auto flex flex-wrap items-center gap-2.5 text-[0.6875rem] text-subtle">
        <span class="inline-flex items-center gap-1">
          <kbd class="rounded-sm border border-line bg-elevated px-1 font-mono text-[0.625rem]">Alt+↑↓</kbd>
          {{ $t('pivot.reorderHint') }}
        </span>
        <span class="inline-flex items-center gap-1">
          <kbd class="rounded-sm border border-line bg-elevated px-1 font-mono text-[0.625rem]">⌫</kbd>
          {{ $t('pivot.removeHint') }}
        </span>
      </div>

      <Btn
        size="sm"
        no-uppercase
        class="pivot-configuration__reset text-muted hover:text-ink"
        :disabled="changeCount === 0"
        :label="$t('general.reset')"
        @click="handleResetDraft"
      />

      <Btn
        size="sm"
        outlined
        no-uppercase
        :label="$t('general.cancel')"
        @click="handleClose"
      />

      <Btn
        size="sm"
        no-uppercase
        class="bg-primary text-on-primary"
        :disabled="changeCount === 0 && !transformError"
        :label="$t('general.apply')"
        @click="handleSubmit"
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

<style scoped lang="scss">
.pivot-configuration {
  container-type: inline-size;
}

.pivot-configuration__tabs {
  display: none;
}

.pivot-configuration__body {
  display: grid;
  grid-template-columns: 262px minmax(0, 1fr);
}

.pivot-configuration__quick {
  display: none;
  background: linear-gradient(to right, transparent, var(--color-surface-elevated, var(--color-elevated)) 12px);
}

.pivot-configuration__row:hover .pivot-configuration__quick,
.pivot-configuration__row:focus-within .pivot-configuration__quick,
.pivot-configuration__row:focus-visible .pivot-configuration__quick {
  display: flex;
}

.pivot-configuration__row:hover .pivot-configuration__badges,
.pivot-configuration__row:focus-within .pivot-configuration__badges,
.pivot-configuration__row:focus-visible .pivot-configuration__badges {
  visibility: hidden;
}

@container (max-width: 560px) {
  .pivot-configuration__tabs {
    display: flex;
  }

  .pivot-configuration__body {
    grid-template-columns: minmax(0, 1fr);
  }

  .pivot-configuration__fields {
    border-right: 0;
  }

  .pivot-configuration__body[data-tab='fields'] .pivot-configuration__roles,
  .pivot-configuration__body[data-tab='layout'] .pivot-configuration__fields {
    display: none;
  }

  .pivot-configuration__hints {
    display: none;
  }

  .pivot-configuration__reset {
    margin-right: auto;
  }
}
</style>
