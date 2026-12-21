<script setup lang="ts">
import { ComparatorEnum } from '$comparatorEnum'
import type { TableColumn } from './models/table-column.model'
import { lowerBound, quickDate, quickPeriod, quickUpperBound, setQuickFilters } from './functions/table-quick-filter'
import { useTableStore } from './stores/table.store'

const props = defineProps<{ column: TableColumn }>()
const emit = defineEmits<{ close: [] }>()
const { classes, displayTimeZone } = useTableStore()
const type = props.column.dataType.replace(/Simple$/, '')
const month = type === 'yearMonth'
const time = type === 'time'
const utc = type === 'timestamp' || !!useRuntimeConfig().public.useUtc
const upper = quickUpperBound(props.column)
const exclusive = upper === ComparatorEnum.LESS_THAN

function initial(op: ComparatorEnum) {
  const value = props.column.filters.find(item => !item.nonInteractive && item.comparator === op)?.value
  if (time) {
    return value
  }

  const date = quickDate(value, exclusive && op === upper)?.toString()

  return month ? date?.slice(0, 7) : date
}

const from = ref<string | undefined>(initial(lowerBound))
const to = ref<string | undefined>(initial(upper))
const invalid = computed(() => !!from.value && !!to.value && from.value > to.value)

function matchesPeriod(start: Temporal.PlainDate, end: Temporal.PlainDate) {
  const length = month ? 7 : 10

  return from.value === start.toString().slice(0, length) && to.value === end.toString().slice(0, length)
}

const presets = computed(() => {
  if (time) {
    return []
  }

  const day = today(utc ? 'UTC' : displayTimeZone.value)
  const first = day.with({ day: 1 })
  const year = first.with({ month: 1 })
  const week = day.subtract({ days: day.dayOfWeek - 1 })

  return [
    ...month
      ? []
      : [
          { label: $t('general.today'), start: day, end: day },
          { label: $t('table.yesterday'), start: day.subtract({ days: 1 }), end: day.subtract({ days: 1 }) },
          { label: $t('table.lastDays', { count: 7 }), start: day.subtract({ days: 6 }), end: day },
          { label: $t('table.lastDays', { count: 30 }), start: day.subtract({ days: 29 }), end: day },
          { label: $t('table.thisWeek'), start: week, end: week.add({ days: 6 }) },
        ],
    { label: $t('table.thisMonth'), start: first, end: first.with({ day: first.daysInMonth }) },
    { label: $t('table.lastMonth'), start: first.subtract({ months: 1 }), end: first.subtract({ days: 1 }) },
    { label: $t('table.thisYear'), start: year, end: year.with({ month: 12, day: 31 }) },
  ]
})

function apply(start?: string, end?: string) {
  if (start && end && start > end) {
    return
  }

  const period = quickPeriod(props.column, start, end)
  if ((start && !period.start) || (end && !period.end)) {
    return
  }

  setQuickFilters(props.column, [[lowerBound, period.start], [period.upper, period.end]])
  emit('close')
}
</script>

<template>
  <div
    data-slot="quick-period"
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
        @click="apply(range.from?.toString(), range.to?.toString())"
      />
    </div>
    <div
      v-if="presets.length"
      class="grid grid-cols-2 gap-1 pointer-coarse:gap-1.5"
    >
      <Btn
        v-for="preset in presets"
        :key="preset.label"
        :label="preset.label"
        :aria-pressed="matchesPeriod(preset.start, preset.end)"
        :ui="{ base: classes.quickPreset }"
        size="xm"
        no-uppercase
        @click="apply(preset.start.toString(), preset.end.toString())"
      />
    </div>
    <div class="grid grid-cols-2 gap-2">
      <template v-if="month">
        <YearMonthSelector
          :model-value="from"
          value-format="year-month"
          :label="$t('table.rangeFrom')"
          clearable
          @update:model-value="from = $event?.toString()"
        />
        <YearMonthSelector
          :model-value="to"
          value-format="year-month"
          :label="$t('table.rangeTo')"
          clearable
          @update:model-value="to = $event?.toString()"
        />
      </template>
      <template v-else-if="time">
        <TimeInput
          v-model="from"
          size="sm"
          :error-takes-space="false"
          :label="$t('table.rangeFrom')"
        />
        <TimeInput
          v-model="to"
          size="sm"
          :error-takes-space="false"
          :label="$t('table.rangeTo')"
        />
      </template>
      <template v-else>
        <DateInput
          :model-value="from"
          format="YYYY-MM-DD"
          :utc
          size="sm"
          :error-takes-space="false"
          :label="$t('table.rangeFrom')"
          @update:model-value="from = $event?.toString()"
        />
        <DateInput
          :model-value="to"
          format="YYYY-MM-DD"
          :utc
          size="sm"
          :error-takes-space="false"
          :label="$t('table.rangeTo')"
          @update:model-value="to = $event?.toString()"
        />
      </template>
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
        @click="apply()"
      />
      <Btn
        size="xm"
        no-uppercase
        class="bg-primary px-3 text-on-primary pointer-coarse:min-h-8"
        :disabled="invalid"
        :label="$t('general.apply')"
        @click="apply(from, to)"
      />
    </div>
  </div>
</template>
