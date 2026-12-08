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
      contentClass: () => 'flex flex-col gap-2 grow overflow-auto',
      controlsClass: () => 'sticky flex items-center shrink-0 gap-2 bottom-0 z-1 rounded-b-custom',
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
        <section class="grow overflow-auto">
          <header class="section-header">
            <div class="i-material-symbols:apps w-4 h-4" />
            <span>{{ $t('pivot.allFields') }}</span>
          </header>

          <div
            ref="allFieldsEl"
            class="section-content grow overflow-auto"
            data-role="all"
          >
            <div
              v-for="item in draftItems"
              :key="String(item.field)"
              class="pivot-configuration__item p-y-0!"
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

              <span class="grow truncate font-rem-12">
                {{ item._label }}
              </span>
            </div>
          </div>
        </section>

        <!-- Filter fields -->
        <section min-h="40">
          <header class="section-header">
            <div class="i-ic:round-filter-alt w-4 h-4" />
            <span>{{ $t('pivot.filterFields') }}</span>
          </header>

          <div
            ref="filterFieldsEl"
            class="section-content"
            data-role="filter"
          >
            <div
              v-if="dropTarget?.list === 'filter'"
              class="pivot-configuration__drop-line"
              :style="{ top: `${dropTarget.line}px` }"
            />

            <div
              v-for="item in draftFilters"
              :key="`filter-${String(item.field)}`"
              class="pivot-configuration__item flex items-center gap-2 min-h-7 p-2 rounded-custom bg-white dark:bg-dark-950 cursor-grab"
              :data-field="String(item.field)"
              :class="{ 'opacity-50': isDragged('filter', String(item.field)) }"
              data-role="filter"
              tabindex="0"
              @keydown="handleEntryKeydown($event, 'filter', item)"
            >
              <span class="grow truncate font-rem-12">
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
          <header class="section-header">
            <div class="i-material-symbols:view-agenda w-4 h-4" />
            <span>{{ $t('pivot.layout') }}</span>
          </header>

          <div class="p-1 rounded-custom bg-slate-100 dark:bg-dark-900">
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
        <section min-h="40">
          <header class="section-header">
            <div class="i-material-symbols:view-list w-4 h-4" />
            <span>{{ $t('pivot.rowFields') }}</span>
          </header>

          <div
            ref="rowFieldsEl"
            class="section-content"
            data-role="row"
          >
            <div
              v-if="dropTarget?.list === 'row'"
              class="pivot-configuration__drop-line"
              :style="{ top: `${dropTarget.line}px` }"
            />

            <div
              v-for="item in draftRows"
              :key="`row-${String(item.field)}`"
              class="pivot-configuration__item flex items-center gap-2 min-h-7 p-2 rounded-custom bg-white dark:bg-dark-950 cursor-grab"
              :data-field="String(item.field)"
              :class="{ 'opacity-50': isDragged('row', String(item.field)) }"
              data-role="row"
              tabindex="0"
              @keydown="handleEntryKeydown($event, 'row', item)"
            >
              <span class="grow truncate font-rem-12">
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
        <section min-h="40">
          <header class="section-header">
            <div class="i-material-symbols:view-column w-4 h-4" />
            <span>{{ $t('pivot.columnFields') }}</span>
          </header>

          <div
            ref="columnFieldsEl"
            class="section-content"
            data-role="column"
          >
            <div
              v-if="dropTarget?.list === 'column'"
              class="pivot-configuration__drop-line"
              :style="{ top: `${dropTarget.line}px` }"
            />

            <div
              v-for="item in draftColumns"
              :key="`column-${String(item.field)}`"
              class="pivot-configuration__item flex items-center gap-2 min-h-7 p-2 rounded-custom bg-white dark:bg-dark-950 cursor-grab"
              :data-field="String(item.field)"
              :class="{ 'opacity-50': isDragged('column', String(item.field)) }"
              data-role="column"
              tabindex="0"
              @keydown="handleEntryKeydown($event, 'column', item)"
            >
              <span class="grow truncate font-rem-12">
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
        <section min-h="40">
          <header class="section-header">
            <div class="i-material-symbols:functions w-4 h-4" />
            <span>{{ $t('pivot.dataFields') }}</span>
          </header>

          <div
            ref="dataFieldsEl"
            class="section-content"
            data-role="value"
          >
            <div
              v-if="dropTarget?.list === 'value'"
              class="pivot-configuration__drop-line"
              :style="{ top: `${dropTarget.line}px` }"
            />

            <div
              v-for="entry in draftValueEntries"
              :key="entry.id"
              class="pivot-configuration__item flex items-center gap-1 min-h-7 p-2 rounded-custom bg-white dark:bg-dark-950 cursor-grab"
              :data-field="String(entry.item.field)"
              :data-measure-id="entry.id"
              :class="{ 'opacity-50': isDragged('value', entry.id) }"
              data-role="value"
              tabindex="0"
              @keydown="handleEntryKeydown($event, 'value', entry.item, entry.id)"
            >
              <span class="grow truncate font-rem-12">
                {{ entry.item._label }}
              </span>

              <Menu
                w="36"
                h="!auto"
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
                    class="shrink-0 p-y-1.5px! pivot-configuration__no-drag"
                    :label="$t(`summary.${getSummaryType(entry)}`)"
                    :ui="{
                      labelClass: ({ defaults }) => `font-rem-11 p-x-2`,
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
                    w="full"
                    class="pivot-configuration__no-drag"
                    :label="$t(`summary.${summaryType}`)"
                    :color="getSummaryType(entry) === summaryType ? 'primary' : 'ca'"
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

<style scoped lang="scss">
section {
  @apply flex grow flex-col gap-1;

  .section-content {
    @apply relative flex grow flex-col gap-1 overflow-auto p-1 rounded-custom overflow-x-hidden
    bg-slate-100 dark:bg-dark-900;
  }
}

.section-header {
  @apply flex shrink-0 items-center gap-1.5 font-rem-11 font-bold uppercase tracking-wide color-ca p-l-1;
}

.pivot-configuration__item {
  @apply flex items-center gap-2 p-2 rounded-custom cursor-grab;
}

.pivot-configuration__drop-line {
  @apply absolute inset-x-1 h-0.5 rounded-full bg-primary pointer-events-none z-1;
}
</style>
