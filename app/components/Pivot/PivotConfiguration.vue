<script setup lang="ts" vapor generic="T extends IItem = IItem">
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
  items,
  config,
  applyConfiguration,
  cancelTransform,
  transformError,
} = usePivotStore<T>()

const allFieldsEl = useTemplateRef('allFieldsEl')
const rowFieldsEl = useTemplateRef('rowFieldsEl')
const columnFieldsEl = useTemplateRef('columnFieldsEl')
const filterFieldsEl = useTemplateRef('filterFieldsEl')
const dataFieldsEl = useTemplateRef('dataFieldsEl')

const draftItems = ref([]) as Ref<PivotItem<T>[]>
const draftValuesOnRows = ref(false)

const draftRows = computed(() => getPivotItemsBySingleUsage(draftItems.value, 'row'))
const draftColumns = computed(() => getPivotItemsBySingleUsage(draftItems.value, 'column'))
const draftValues = computed(() => getPivotItemsByMultiUsage(draftItems.value, 'value'))
const draftFilters = computed(() => getPivotFilterItems(draftItems.value))

const draftValueEntries = computed(() => getPivotConfigurationValueEntries(draftItems.value))

const { dropTarget, attach: attachDnd, isDragged } = usePivotConfigurationDnd({
  lists: () => [
    allFieldsEl.value,
    rowFieldsEl.value,
    columnFieldsEl.value,
    filterFieldsEl.value,
    dataFieldsEl.value,
  ],
  onDrop: handleDrop,
})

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

function resetDraftItems() {
  draftItems.value = items.value.map(clonePivotItem)
  normalizePivotMeasureIds(draftItems.value)
  draftValuesOnRows.value = !!config.value?.valuesOnRows
  normalizeDraftUsage()
}

function setRoleOrder(role: IPivotConfigurationRole, ordered: PivotItem<T>[]) {
  setPivotConfigurationRoleOrder(draftItems.value, role, ordered)
}

function normalizeDraftUsage() {
  normalizePivotConfigurationUsage(draftItems.value)
}

function addItemToRole(
  item: PivotItem<T>,
  role: IPivotConfigurationRole,
  index: number,
) {
  addPivotConfigurationRole({ items: draftItems.value, item, role, index })
}

function removeItemFromRole(item: PivotItem<T>, role: IPivotConfigurationRole) {
  removePivotConfigurationRole({ items: draftItems.value, item, role })
}

function removeValueEntry(entry: IPivotConfigurationValueEntry<T>) {
  removePivotConfigurationRole({
    items: draftItems.value,
    item: entry.item,
    role: 'value',
    measureId: entry.id,
  })
}

function removeRoleEntry(
  item: PivotItem<T>,
  role: IPivotConfigurationRole,
  measureId?: string,
) {
  removePivotConfigurationRole({ items: draftItems.value, item, role, measureId })
}

function toggleItem(item: PivotItem<T>) {
  togglePivotConfigurationItem({ items: draftItems.value, item })
}

function getRoleEntries(role: Exclude<IPivotConfigurationRole, 'value'>) {
  return role === 'row'
    ? draftRows.value
    : role === 'column'
      ? draftColumns.value
      : draftFilters.value
}

/**
 * A dragged entry landed at `drop.index` among the target list's other entries: a field from the field list is added
 * (it stays there), an entry from another list moves, an entry in its own list is reordered.
 */
function handleDrop(source: IPivotConfigurationDragSource, drop: IPivotConfigurationDrop) {
  const item = draftItems.value.find(item => String(item.field) === source.field)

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
    if (source.list !== 'all') {
      removeRoleEntry(item, source.list, source.measureId)
    }

    addItemToRole(item, drop.list, drop.index)
  }

  normalizeDraftUsage()
}

function handleEntryKeydown(
  event: KeyboardEvent,
  role: IPivotConfigurationRole,
  item: PivotItem<T>,
  measureId?: string,
) {
  if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) {
    return
  }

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
}

function handleSummaryTypeChange(
  entry: IPivotConfigurationValueEntry<T>,
  summaryType: SummaryEnum,
) {
  entry.slot.summaryType = summaryType

  $hide()
}

function getSummaryType(entry: IPivotConfigurationValueEntry<T>) {
  return entry.slot.summaryType ?? SummaryEnum.SUM
}

async function handleSubmit() {
  normalizeDraftUsage()

  // Draft is the source of truth on apply; re-clone so we never submit shared
  // reactive usage references from the live `items` computed.
  const nextItems = draftItems.value.map(clonePivotItem)

  const applied = await applyConfiguration({
    items: nextItems,
    config: {
      ...config.value,
      valuesOnRows: draftValuesOnRows.value,
    },
  })

  if (applied) {
    emit('submit')
  }
}

watch(() => props.isOpen, async isOpen => {
  if (!isOpen) {
    cancelTransform()

    return
  }

  resetDraftItems()
  await nextTick()
  attachDnd()
})

onMounted(() => {
  resetDraftItems()
  attachDnd()
})

onBeforeUnmount(() => {
  cancelTransform()
})
</script>

<template>
  <Form
    :label="$t('general.apply')"
    :icon="false"
    :ui="{
      content: 'static p-0',
      controls: 'border-t-0 bg-transparent p-0',
    }"
    :submit-btn-props="{ size: 'sm', noUppercase: true }"
    @submit="handleSubmit"
  >
    <Banner
      v-if="transformError"
      variant="error"
      outlined
      :label="transformError.message"
    />

    <div class="flex-1 grid grid-cols-2 gap-3 overflow-auto">
      <!-- Left column -->
      <div class="flex flex-col gap-3 overflow-auto">
        <!-- All fields -->
        <section class="flex grow flex-col gap-1 overflow-auto">
          <header class="section-header flex shrink-0 items-center gap-1.5 pl-1 text-[0.6875rem] font-bold tracking-wide text-subtle uppercase">
            <div
              class="i-material-symbols:apps size-4"
              aria-hidden="true"
            />
            <span>{{ $t('pivot.allFields') }}</span>
          </header>

          <div
            ref="allFieldsEl"
            class="section-content relative flex grow flex-col gap-1 overflow-auto overflow-x-hidden rounded-custom bg-surface-alt p-1"
            data-role="all"
          >
            <div
              v-for="item in draftItems"
              :key="String(item.field)"
              class="pivot-configuration__item flex cursor-grab items-center gap-2 rounded-custom p-2 py-0!"
              :data-field="String(item.field)"
            >
              <Checkbox
                :model-value="isPivotConfigurationItemUsed(item)"
                :check-value="true"
                :uncheck-value="false"
                size="sm"
                no-hover-effect
                class="pivot-configuration__no-drag shrink-0"
                @update:model-value="toggleItem(item)"
              />

              <QueryBuilderItemDataTypeShortcut
                :data-type="item.dataType"
                class="shrink-0"
              />

              <span class="grow truncate text-xs">
                {{ item._label }}
              </span>
            </div>
          </div>
        </section>

        <!-- Filter fields -->
        <section class="flex grow flex-col gap-1 min-h-40">
          <header class="section-header flex shrink-0 items-center gap-1.5 pl-1 text-[0.6875rem] font-bold tracking-wide text-subtle uppercase">
            <div
              class="i-ic:round-filter-alt size-4"
              aria-hidden="true"
            />
            <span>{{ $t('pivot.filterFields') }}</span>
          </header>

          <div
            ref="filterFieldsEl"
            class="section-content relative flex grow flex-col gap-1 overflow-auto overflow-x-hidden rounded-custom bg-surface-alt p-1"
            data-role="filter"
          >
            <div
              v-if="dropTarget?.list === 'filter'"
              class="pivot-configuration__drop-line pointer-events-none absolute inset-x-1 z-1 h-0.5 rounded-full bg-primary"
              :style="{ top: `${dropTarget.line}px` }"
            />

            <div
              v-for="item in draftFilters"
              :key="`filter-${String(item.field)}`"
              class="pivot-configuration__item flex items-center gap-2 min-h-7 p-2 rounded-custom bg-surface dark:bg-darker cursor-grab"
              :data-field="String(item.field)"
              :class="{ 'opacity-50': isDragged('filter', String(item.field)) }"
              data-role="filter"
              tabindex="0"
              @keydown="handleEntryKeydown($event, 'filter', item)"
            >
              <span class="grow truncate text-xs">
                {{ item._label }}
              </span>

              <Btn
                preset="TRASH"
                size="auto"
                :aria-label="$t('pivot.removeField', { field: item._label })"
                class="pivot-configuration__no-drag"
                @click="removeItemFromRole(item, 'filter')"
              />
            </div>
          </div>
        </section>
      </div>

      <!-- Right column -->
      <div class="flex flex-col gap-3 h-full">
        <!-- Layout -->
        <div class="flex flex-col gap-2">
          <header class="section-header flex shrink-0 items-center gap-1.5 pl-1 text-[0.6875rem] font-bold tracking-wide text-subtle uppercase">
            <div
              class="i-material-symbols:view-agenda size-4"
              aria-hidden="true"
            />
            <span>{{ $t('pivot.layout') }}</span>
          </header>

          <div class="rounded-custom bg-surface-alt p-1">
            <Checkbox
              v-model="draftValuesOnRows"
              size="sm"
              no-hover-effect
              class="pivot-configuration__no-drag"
              :label="$t('pivot.valuesOnRows')"
              :disabled="draftValues.length < 2"
            />
          </div>
        </div>

        <!-- Row fields -->
        <section class="flex grow flex-col gap-1 min-h-40">
          <header class="section-header flex shrink-0 items-center gap-1.5 pl-1 text-[0.6875rem] font-bold tracking-wide text-subtle uppercase">
            <div
              class="i-material-symbols:view-list size-4"
              aria-hidden="true"
            />
            <span>{{ $t('pivot.rowFields') }}</span>
          </header>

          <div
            ref="rowFieldsEl"
            class="section-content relative flex grow flex-col gap-1 overflow-auto overflow-x-hidden rounded-custom bg-surface-alt p-1"
            data-role="row"
          >
            <div
              v-if="dropTarget?.list === 'row'"
              class="pivot-configuration__drop-line pointer-events-none absolute inset-x-1 z-1 h-0.5 rounded-full bg-primary"
              :style="{ top: `${dropTarget.line}px` }"
            />

            <div
              v-for="item in draftRows"
              :key="`row-${String(item.field)}`"
              class="pivot-configuration__item flex items-center gap-2 min-h-7 p-2 rounded-custom bg-surface dark:bg-darker cursor-grab"
              :data-field="String(item.field)"
              :class="{ 'opacity-50': isDragged('row', String(item.field)) }"
              data-role="row"
              tabindex="0"
              @keydown="handleEntryKeydown($event, 'row', item)"
            >
              <span class="grow truncate text-xs">
                {{ item._label }}
              </span>

              <Btn
                preset="TRASH"
                size="auto"
                :aria-label="$t('pivot.removeField', { field: item._label })"
                class="pivot-configuration__no-drag"
                @click="removeItemFromRole(item, 'row')"
              />
            </div>
          </div>
        </section>

        <!-- Column fields -->
        <section class="flex grow flex-col gap-1 min-h-40">
          <header class="section-header flex shrink-0 items-center gap-1.5 pl-1 text-[0.6875rem] font-bold tracking-wide text-subtle uppercase">
            <div
              class="i-material-symbols:view-column size-4"
              aria-hidden="true"
            />
            <span>{{ $t('pivot.columnFields') }}</span>
          </header>

          <div
            ref="columnFieldsEl"
            class="section-content relative flex grow flex-col gap-1 overflow-auto overflow-x-hidden rounded-custom bg-surface-alt p-1"
            data-role="column"
          >
            <div
              v-if="dropTarget?.list === 'column'"
              class="pivot-configuration__drop-line pointer-events-none absolute inset-x-1 z-1 h-0.5 rounded-full bg-primary"
              :style="{ top: `${dropTarget.line}px` }"
            />

            <div
              v-for="item in draftColumns"
              :key="`column-${String(item.field)}`"
              class="pivot-configuration__item flex items-center gap-2 min-h-7 p-2 rounded-custom bg-surface dark:bg-darker cursor-grab"
              :data-field="String(item.field)"
              :class="{ 'opacity-50': isDragged('column', String(item.field)) }"
              data-role="column"
              tabindex="0"
              @keydown="handleEntryKeydown($event, 'column', item)"
            >
              <span class="grow truncate text-xs">
                {{ item._label }}
              </span>

              <Btn
                preset="TRASH"
                size="auto"
                :aria-label="$t('pivot.removeField', { field: item._label })"
                class="pivot-configuration__no-drag"
                @click="removeItemFromRole(item, 'column')"
              />
            </div>
          </div>
        </section>

        <!-- Data fields -->
        <section class="flex grow flex-col gap-1 min-h-40">
          <header class="section-header flex shrink-0 items-center gap-1.5 pl-1 text-[0.6875rem] font-bold tracking-wide text-subtle uppercase">
            <div
              class="i-material-symbols:functions size-4"
              aria-hidden="true"
            />
            <span>{{ $t('pivot.dataFields') }}</span>
          </header>

          <div
            ref="dataFieldsEl"
            class="section-content relative flex grow flex-col gap-1 overflow-auto overflow-x-hidden rounded-custom bg-surface-alt p-1"
            data-role="value"
          >
            <div
              v-if="dropTarget?.list === 'value'"
              class="pivot-configuration__drop-line pointer-events-none absolute inset-x-1 z-1 h-0.5 rounded-full bg-primary"
              :style="{ top: `${dropTarget.line}px` }"
            />

            <div
              v-for="entry in draftValueEntries"
              :key="entry.id"
              class="pivot-configuration__item flex items-center gap-1 min-h-7 p-2 rounded-custom bg-surface dark:bg-darker cursor-grab"
              :data-field="String(entry.item.field)"
              :data-measure-id="entry.id"
              :class="{ 'opacity-50': isDragged('value', entry.id) }"
              data-role="value"
              tabindex="0"
              @keydown="handleEntryKeydown($event, 'value', entry.item, entry.id)"
            >
              <span class="grow truncate text-xs">
                {{ entry.item._label }}
              </span>

              <Menu
                :ui="{ base: 'h-auto w-36' }"
                dense
                no-uplift
              >
                <template #trigger="{ props: triggerProps }">
                  <Btn
                    size="auto"
                    no-uppercase
                    no-hover-effect
                    :ripple="false"
                    align="left"
                    icon="i-flowbite:chevron-right-outline order-last rotate-90"
                    class="pivot-configuration__no-drag shrink-0 py-[1.5px]!"
                    :label="$t(`summary.${getSummaryType(entry)}`)"
                    :ui="{
                      labelClass: () => 'px-2 text-[0.6875rem]',
                    }"
                    v-bind="triggerProps"
                  />
                </template>

                <div class="flex flex-col gap-0.5 p-1">
                  <Btn
                    v-for="summaryType in SUMMARY_OPTIONS"
                    :key="summaryType"
                    size="sm"
                    no-uppercase
                    class="pivot-configuration__no-drag w-full"
                    :class="getSummaryType(entry) === summaryType ? 'text-primary' : 'text-ca'"
                    :label="$t(`summary.${summaryType}`)"
                    @click="handleSummaryTypeChange(entry, summaryType)"
                  />
                </div>
              </Menu>

              <Btn
                preset="TRASH"
                size="auto"
                :aria-label="$t('pivot.removeMeasure', { field: entry.item._label })"
                class="pivot-configuration__no-drag"
                @click="removeValueEntry(entry)"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  </Form>
</template>
