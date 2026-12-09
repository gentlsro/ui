<script setup lang="ts" vapor>
// Types
import type { IMonthSelectorGridProps } from './types/month-selector-grid-props.type'

// Constants
import { MONTH_SELECTOR_GRID_DEFAULT_PROPS } from './constants/month-selector-grid-default-props.constant'

// Composables
import { useSelectorDates } from './composables/useSelectorDates'

const props = withDefaults(defineProps<IMonthSelectorGridProps>(), {
  ...getComponentProps('monthSelectorGrid'),
})

// Utils
const { formatDate } = useDateUtils()
const mergedProps = computed(() => {
  return getComponentMergedProps('monthSelectorGrid', props)
})

// Layout
const model = defineModel<Datetime>()

// Today and the model in the zone the grid is shown in, so near midnight the
// server and the hydrating browser mark the same current and selected month
const { nowValue, dateObj } = useSelectorDates({ model, utc: () => props.utc })
const nowMonth = computed(() => `${nowValue.value.year}-${nowValue.value.month - 1}`)

const months = computed(() => {
  const zone = props.utc ? 'UTC' : localTimeZone()

  return Array.from({ length: 12 }, (_, idx) => {
    const date = Temporal.PlainDate.from({ year: nowValue.value.year, month: idx + 1, day: 1 }).toZonedDateTime(zone)

    return { idx, date: date.epochMilliseconds }
  })
})

/**
 * Today's month is marked only while the shown year is the current one, so an
 * empty model (shown as today) marks it and a model in another year does not
 */
function getMonthState(idx: number) {
  const isSelected = !isNil(model.value) && dateObj.value.month - 1 === idx

  return {
    'is-selected': isSelected,
    'is-current': !isSelected && nowMonth.value === `${dateObj.value.year}-${idx}`,
  }
}

function handleMonthSelect(month: number) {
  model.value = startOf(dateObj.value.with({ month: month + 1 }), 'month').epochMilliseconds
}

// Styles - container
const containerClass = computed(() => {
  return mergedProps.value?.ui?.containerClass?.({
    defaults: MONTH_SELECTOR_GRID_DEFAULT_PROPS.ui.containerClass(),
  })
})

const containerStyle = computed(() => {
  return mergedProps.value?.ui?.containerStyle?.()
})

// Styles - month button
const monthBtnClass = computed(() => {
  return mergedProps.value?.ui?.monthBtnClass?.({
    defaults: MONTH_SELECTOR_GRID_DEFAULT_PROPS.ui.monthBtnClass(),
  })
})

const monthBtnStyle = computed(() => {
  return mergedProps.value?.ui?.monthBtnStyle?.()
})
</script>

<template>
  <div
    class="month-selector-grid"
    :class="containerClass"
    :style="containerStyle"
  >
    <Btn
      v-for="m in months"
      :key="m.idx"
      :label="formatDate(m.date, utc ? 'utcMonth' : 'month')"
      tabindex="-1"
      size="sm"
      no-uppercase
      :class="[getMonthState(m.idx), monthBtnClass]"
      :style="monthBtnStyle"
      @click="handleMonthSelect(m.idx)"
      @mousedown.stop.prevent
    />
  </div>
</template>
