<script setup lang="ts">
import {
  lowerBound,
  quickNumber,
  quickNumberLabel,
  quickNumberOptions,
  setQuickFilters,
  upperBound,
} from './functions/table-quick-filter'
import { getFilterRowValue } from '#layers/utilities/app/functions/filter-data'
import type { ITableRangeData } from './types/table-range.type'
import { tableLocalRange, tableRangeBars, tableRangePreview, tableRangeSummary } from './functions/table-range'
import { scrubTo } from '@ui-sdk/core/number'
import type { TableColumn } from './models/table-column.model'
import { useTableStore } from './stores/table.store'

const props = defineProps<{ column: TableColumn }>()
const emit = defineEmits<{ close: [] }>()
const { rows, search, queryBuilder, internalColumns, classes, loadData, hasMore, totalRows } = useTableStore()
const { currentLocaleCode, currentLocale } = useLocale()
const options = computed(() => quickNumberOptions(props.column, currentLocale.value))
const duration = props.column.dataType.startsWith('duration')
const filters = props.column.filters.filter(item => !item.nonInteractive)
const from = ref(quickNumber(filters.find(item => item.comparator === lowerBound)?.value))
const to = ref(quickNumber(filters.find(item => item.comparator === upperBound)?.value))
const invalid = computed(() => !isNil(from.value) && !isNil(to.value) && from.value > to.value)

const remote = shallowRef<ITableRangeData | null>(null)
const isLoading = ref(false)
const error = shallowRef<unknown>()

// Draft bounds are local to the panel. Only changes in the surrounding query refetch.
const context = computed(() => {
  const column = props.column
  if (!column.getRangeValues) {
    return
  }

  return {
    search: search.value,
    queryBuilder: queryBuilder.value,
    columnFilters: internalColumns.value.flatMap(col => col.filterDbQuery)
      .filter(item => item.field !== column.field || item.nonInteractive),
  }
})

watch(context, async (query, _, onCleanup) => {
  let stale = false
  onCleanup(() => stale = true)
  remote.value = null
  error.value = undefined
  isLoading.value = !!query
  if (!query) {
    return
  }

  try {
    const result = await props.column.getRangeValues!(query)
    if (!stale) {
      remote.value = result
    }
  } catch (cause) {
    if (!stale) {
      error.value = cause
    }
  } finally {
    if (!stale) {
      isLoading.value = false
    }
  }
}, { immediate: true, deep: true })

const source = computed(() => {
  if (props.column.getRangeValues) {
    return remote.value
  }

  // A sorted page can make a tiny slice look like the entire distribution.
  if (loadData.value?.fnc || hasMore.value || totalRows.value > rows.value.length) {
    return null
  }

  return rows.value.map(row => getFilterRowValue(row, props.column))
})

const values = computed(() => {
  if (!source.value || 'min' in source.value) {
    return []
  }

  return source.value.map(quickNumber).filter(value => !isNil(value)).sort((a, b) => a - b)
})

const summary = computed(() => {
  const data = source.value

  return data && 'min' in data ? tableRangeSummary(data) : undefined
})

const local = computed(() => tableLocalRange(values.value))
const distribution = computed(() => summary.value ?? local.value)
const preview = computed(() => tableRangePreview(values.value, local.value, from.value, to.value))
const bars = computed(() => summary.value?.histogram.length
  ? tableRangeBars(summary.value, from.value, to.value)
  : preview.value.bars ?? [])

function move(value: number | number[]) {
  const domain = distribution.value
  if (!domain || !Array.isArray(value)) {
    return
  }

  // A typed bound may be outside the current context or between slider steps.
  // Leave it intact when only the other thumb moved.
  const { min, max, step } = domain
  const grid = { min, max, step }
  if (value[0] !== scrubTo(from.value ?? min, grid).value) {
    from.value = value[0] === domain.min ? undefined : value[0]
  }
  if (value[1] !== scrubTo(to.value ?? max, grid).value) {
    to.value = value[1] === domain.max ? undefined : value[1]
  }
}

function apply() {
  if (invalid.value) {
    return
  }

  setQuickFilters(props.column, [[lowerBound, from.value], [upperBound, to.value]])
  emit('close')
}

function preset(start?: number | string, end?: number | string) {
  from.value = quickNumber(start)
  to.value = quickNumber(end)
  apply()
}

function clear() {
  props.column.clearFilters()
  emit('close')
}

function format(value: number) {
  return quickNumberLabel(props.column, value, currentLocaleCode.value, options.value)
}
</script>

<template>
  <div
    data-slot="quick-filter-range"
    :class="classes.quickRange"
  >
    <div
      v-if="column.quickFilterRanges?.length"
      class="flex flex-wrap gap-1 pointer-coarse:gap-1.5"
    >
      <Btn
        v-for="range in column.quickFilterRanges"
        :key="range.label"
        :ui="{ base: classes.quickPreset }"
        :label="range.label"
        :aria-pressed="from === range.from && to === range.to"
        size="xm"
        no-uppercase
        @click="preset(range.from, range.to)"
      />
    </div>
    <LoaderBlock v-if="isLoading" />
    <Banner
      v-else-if="error"
      variant="error"
      :label="$t('general.errorOccured')"
    />
    <template v-else-if="distribution">
      <div
        v-if="local"
        class="flex items-center justify-between text-xs text-subtle"
      >
        {{ column.getRangeValues ? $t('table.rangeMatches') : $t('table.rangeLoaded') }}
        <strong
          data-slot="range-count"
          class="text-primary-ink tabular-nums"
          aria-live="polite"
        >{{ preview.count }} / {{ values.length }}</strong>
      </div>
      <div
        v-else-if="summary?.histogram.length"
        class="flex items-center justify-between text-xs text-subtle"
      >
        {{ $t('table.rangeDistribution') }}
        <strong class="tabular-nums">{{ summary.total.toLocaleString(currentLocaleCode) }}</strong>
      </div>
      <div>
        <div
          v-if="bars.length"
          data-slot="range-histogram"
          aria-hidden="true"
          class="relative"
          :class="classes.quickRangeChart"
        >
          <div
            v-for="(bar, index) in bars"
            :key="index"
            class="absolute bottom-0 pr-[2px]"
            :style="{ left: bar.left, width: bar.width, height: bar.height }"
          >
            <div class="h-full rounded-t-xs bg-line">
              <div
                :class="classes.quickRangeBar"
                class="h-full"
                :style="{ clipPath: bar.clipPath }"
              />
            </div>
          </div>
        </div>
        <RangeInput
          v-if="distribution.min < distribution.max"
          :model-value="[from ?? distribution.min, to ?? distribution.max]"
          :min="distribution.min"
          :max="distribution.max"
          :step="distribution.step"
          bubble="never"
          :thumb-labels="[$t('table.rangeFrom'), $t('table.rangeTo')]"
          :aria-label="column._label"
          size="sm"
          @update:model-value="move"
        />
        <div class="flex justify-between px-1 text-xs text-subtle tabular-nums">
          <span>{{ format(distribution.min) }}</span>
          <span v-if="distribution.min !== distribution.max">{{ format(distribution.max) }}</span>
        </div>
      </div>
    </template>
    <span
      v-else-if="source"
      class="text-xs text-subtle"
    >{{ $t('table.rangeEmpty') }}</span>
    <div
      v-if="duration"
      class="grid gap-2"
    >
      <DurationInput
        v-model="from"
        :label="[$t('table.rangeFrom'), options.unit].filter(Boolean).join(' · ')"
        size="sm"
        :error-takes-space="false"
        @enter="apply"
      />
      <DurationInput
        v-model="to"
        :label="[$t('table.rangeTo'), options.unit].filter(Boolean).join(' · ')"
        size="sm"
        :error-takes-space="false"
        @enter="apply"
      />
    </div>
    <div
      v-else
      class="grid grid-cols-2 gap-2"
    >
      <NumberInput
        :model-value="from"
        :label="[$t('table.rangeFrom'), options.unit].filter(Boolean).join(' · ')"
        :placeholder="distribution && format(distribution.min)"
        :step="null"
        :fraction-digits="options.digits"
        :error-takes-space="false"
        size="sm"
        @update:model-value="from = $event ?? undefined"
        @enter="apply"
      />
      <NumberInput
        :model-value="to"
        :label="[$t('table.rangeTo'), options.unit].filter(Boolean).join(' · ')"
        :placeholder="distribution && format(distribution.max)"
        :step="null"
        :fraction-digits="options.digits"
        :error-takes-space="false"
        size="sm"
        @update:model-value="to = $event ?? undefined"
        @enter="apply"
      />
    </div>
    <span
      v-if="invalid"
      role="alert"
      class="text-xs text-danger-ink"
    >{{ $t('table.rangeInvalid') }}</span>
    <div class="flex items-center justify-between">
      <Btn
        size="xm"
        no-uppercase
        class="text-subtle pointer-coarse:min-h-8"
        :label="$t('general.clearFilter')"
        @click="clear"
      />
      <Btn
        size="xm"
        no-uppercase
        class="bg-primary px-3 text-on-primary pointer-coarse:min-h-8"
        :disabled="invalid"
        :label="$t('general.apply')"
        @click="apply"
      />
    </div>
  </div>
</template>
