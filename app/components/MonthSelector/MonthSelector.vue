<script setup lang="ts">
// Types
import type { IMonthSelectorProps } from './types/month-selector-props.type'

// Constants
import { MONTH_SELECTOR_DEFAULT_PROPS } from './constants/month-selector-default-props.constant'
import { $bp } from '../../constants/breakpoints'

// Composables
import { useSelectorDates } from './composables/useSelectorDates'

const props = withDefaults(defineProps<IMonthSelectorProps>(), {
  ...getComponentProps('monthSelector'),
})

// Utils
const { formatDate } = useDateUtils()

const mergedProps = computed(() => {
  return getComponentMergedProps('monthSelector', props)
})

// Layout
const model = defineModel<Datetime>()

// Today and the model in the zone the selector is shown in, so near midnight
// the server and the hydrating browser show the same month
const { timeZone, nowValue, dateObj } = useSelectorDates({ model, utc: () => props.utc })
const nowMonth = computed(() => `${nowValue.value.year}-${nowValue.value.month - 1}`)

// An empty model shows today's month, the one the arrows step from. Today is
// passed as a timestamp, so it is formatted in the display zone like an instant
const shownValue = computed(() => model.value ?? nowValue.value.epochMilliseconds)

const monthBtn = useTemplateRef('monthBtn')
const isMonthSelectorVisible = ref(false)

const month = computed(() => dateObj.value.month - 1)

const months = computed(() => {
  const zone = props.utc ? 'UTC' : localTimeZone()

  return Array.from({ length: 12 }, (_, idx) => {
    const date = Temporal.PlainDate.from({ year: nowValue.value.year, month: idx + 1, day: 1 }).toZonedDateTime(zone)

    return { idx, date: date.epochMilliseconds }
  })
})

/**
 * Today's month is marked only while the shown year is the current one, and
 * a month is selected only when there is a model to select from
 */
function getMonthState(idx: number) {
  const isSelected = !isNil(model.value) && month.value === idx

  return {
    'is-selected': isSelected,
    'is-current': !isSelected && nowMonth.value === `${dateObj.value.year}-${idx}`,
  }
}

function handleMonthSelect(idx: number, callback?: () => void) {
  model.value = dateObj.value.add({ months: idx - month.value }).epochMilliseconds
  callback?.()
}

// Styles - container
const containerClass = computed(() => {
  return mergedProps.value?.ui?.containerClass?.({
    defaults: MONTH_SELECTOR_DEFAULT_PROPS.ui.containerClass(),
  })
})

const containerStyle = computed(() => {
  return mergedProps.value?.ui?.containerStyle?.()
})

// Styles - previous button
const previousBtnClass = computed(() => {
  return mergedProps.value?.ui?.previousBtnClass?.({
    defaults: MONTH_SELECTOR_DEFAULT_PROPS.ui.previousBtnClass(),
  })
})

const previousBtnStyle = computed(() => {
  return mergedProps.value?.ui?.previousBtnStyle?.()
})

// Styles - current button
const currentBtnClass = computed(() => {
  return mergedProps.value?.ui?.currentBtnClass?.({
    defaults: MONTH_SELECTOR_DEFAULT_PROPS.ui.currentBtnClass(),
  })
})

const currentBtnStyle = computed(() => {
  return mergedProps.value?.ui?.currentBtnStyle?.()
})

// Styles - next button
const nextBtnClass = computed(() => {
  return mergedProps.value?.ui?.nextBtnClass?.({
    defaults: MONTH_SELECTOR_DEFAULT_PROPS.ui.nextBtnClass(),
  })
})

const nextBtnStyle = computed(() => {
  return mergedProps.value?.ui?.nextBtnStyle?.()
})

// Styles - grid container
const gridContainerClass = computed(() => {
  return mergedProps.value?.ui?.gridContainerClass?.({
    defaults: MONTH_SELECTOR_DEFAULT_PROPS.ui.gridContainerClass(),
  })
})

const gridContainerStyle = computed(() => {
  return mergedProps.value?.ui?.gridContainerStyle?.()
})

// Styles - month button
const monthBtnClass = computed(() => {
  return mergedProps.value?.ui?.monthBtnClass?.({
    defaults: MONTH_SELECTOR_DEFAULT_PROPS.ui.monthBtnClass(),
  })
})

const monthBtnStyle = computed(() => {
  return mergedProps.value?.ui?.monthBtnStyle?.()
})
</script>

<template>
  <div
    class="month-selector"
    :class="containerClass"
    :style="containerStyle"
  >
    <!-- Previous -->
    <Btn
      no-press-effect
      size="auto"
      icon="i-lucide:chevron-left"
      :aria-label="$t('dateSelectors.previousMonth')"
      :class="previousBtnClass"
      :style="previousBtnStyle"
      @click="handleMonthSelect(month - 1)"
      @mousedown.stop.prevent=""
    />

    <!-- Current month -->
    <Btn
      ref="monthBtn"
      no-press-effect
      size="sm"
      no-uppercase
      :label="formatDate(shownValue, utc ? 'utcMonth' : 'month', timeZone)"
      :class="currentBtnClass"
      :style="currentBtnStyle"
    />

    <!-- Next -->
    <Btn
      no-press-effect
      size="auto"
      icon="i-lucide:chevron-right"
      :aria-label="$t('dateSelectors.nextMonth')"
      :class="nextBtnClass"
      :style="nextBtnStyle"
      @click="handleMonthSelect(month + 1)"
      @mousedown.stop.prevent
    />

    <!-- Month selector menu -->
    <Menu
      v-model="isMonthSelectorVisible"
      :fit="false"
      no-uplift
      :target="monthBtn"
      :reference-target="$bp.isGreaterOrEqual('xm') ? referenceTarget : undefined"
    >
      <template #default="{ hide }">
        <div
          :class="gridContainerClass"
          :style="gridContainerStyle"
        >
          <Btn
            v-for="m in months"
            :key="m.idx"
            no-press-effect
            :label="formatDate(m.date, utc ? 'utcMonth' : 'month')"
            no-uppercase
            size="sm"
            :class="[getMonthState(m.idx), monthBtnClass]"
            :style="monthBtnStyle"
            @click="handleMonthSelect(m.idx, hide)"
            @mousedown.stop.prevent
          />
        </div>
      </template>
    </Menu>
  </div>
</template>
