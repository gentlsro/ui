<script setup lang="ts">
// Theme
import { datePickerTheme } from './date-picker.theme'
import type { IDatePickerUi } from './date-picker.theme'

type IProps = {
  view: 'months' | 'years'
  date: Datetime
  years: number[]
  utc?: boolean
  ui?: IDatePickerUi
}

const props = defineProps<IProps>()
const emits = defineEmits<{
  select: [value: number]
  navigate: [direction: number]
}>()

// Utils
const { formatDate } = useDateUtils()
const theme = datePickerTheme()

const transitionName = ref('years-next')
watch(() => props.years[0], (year, previous) => {
  if (!isNil(year) && !isNil(previous)) {
    transitionName.value = year > previous ? 'years-next' : 'years-previous'
  }
})

const period = useTemplateRef('period')
let suppressClick = false

usePointerSwipe(() => props.view === 'years' ? period.value : null, {
  threshold: 50,
  onSwipeStart: () => suppressClick = false,
  onSwipe: () => suppressClick = true,
  onSwipeEnd(event, direction) {
    if (event.type === 'pointercancel' || props.view !== 'years') {
      return
    }

    if (direction === 'left' || direction === 'right') {
      emits('navigate', direction === 'left' ? 1 : -1)
    }
  },
})

function handleClick(event: MouseEvent) {
  // A drag must not select the year where the gesture started.
  if (suppressClick) {
    event.preventDefault()
    event.stopPropagation()
    suppressClick = false
  }
}

// Layout
const dateObj = computed(() => toPlainDate(props.date, { utc: props.utc }) ?? today(props.utc ? 'UTC' : undefined))
const selected = computed(() => props.view === 'months' ? dateObj.value.month - 1 : dateObj.value.year)

const options = computed(() => {
  return props.view === 'months'
    ? Array.from({ length: 12 }, (_, value) => ({
        value,
        label: formatDate(dateObj.value.with({ month: value + 1 }), props.utc ? 'utcMonth' : 'month'),
      }))
    : props.years.map(value => ({ value, label: String(value) }))
})
</script>

<template>
  <div
    ref="period"
    data-slot="period"
    :data-view="view"
    :class="theme.period({ class: ui?.period })"
    @click.capture="handleClick"
  >
    <Btn
      v-if="view === 'years'"
      no-press-effect
      size="auto"
      icon="i-lucide:chevron-left size-5"
      :class="theme.pageBtn({ class: ui?.pageBtn })"
      :aria-label="$t('dateSelectors.earlierYears')"
      data-picker-previous-years
      @click="$emit('navigate', -1)"
    />

    <div :class="theme.pages({ class: ui?.pages })">
      <Transition
        :name="transitionName"
        :css="view === 'years'"
        @before-enter="el => el.removeAttribute('inert')"
        @before-leave="el => el.setAttribute('inert', '')"
      >
        <div
          :key="view === 'years' ? years[0] : view"
          data-slot="choices"
          :data-view="view"
          :class="theme.choices({ class: ui?.choices })"
          :data-picker-month-grid="view === 'months' ? '' : undefined"
          :data-picker-year-grid="view === 'years' ? '' : undefined"
        >
          <Btn
            v-for="option in options"
            :key="option.value"
            no-press-effect
            no-uppercase
            size="auto"
            data-slot="choice"
            :class="theme.choice({ class: ui?.choice })"
            :label="option.label"
            :aria-pressed="selected === option.value"
            :data-selected="selected === option.value || undefined"
            :data-picker-month="view === 'months' ? option.value : undefined"
            :data-picker-year="view === 'years' ? option.value : undefined"
            @click="$emit('select', option.value)"
          />
        </div>
      </Transition>
    </div>

    <Btn
      v-if="view === 'years'"
      no-press-effect
      size="auto"
      icon="i-lucide:chevron-right size-5"
      :class="theme.pageBtn({ class: ui?.pageBtn })"
      :aria-label="$t('dateSelectors.laterYears')"
      data-picker-next-years
      @click="$emit('navigate', 1)"
    />
  </div>
</template>

<style scoped>
.years-next-enter-active,
.years-next-leave-active,
.years-previous-enter-active,
.years-previous-leave-active {
  transition:
    transform 240ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 240ms ease;
}

.years-next-leave-active,
.years-previous-leave-active {
  pointer-events: none;
}

.years-next-enter-from,
.years-previous-leave-to {
  transform: translateX(100%);
  opacity: 0;
}

.years-next-leave-to,
.years-previous-enter-from {
  transform: translateX(-100%);
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .years-next-enter-active,
  .years-next-leave-active,
  .years-previous-enter-active,
  .years-previous-leave-active {
    transition: none;
  }
}
</style>
