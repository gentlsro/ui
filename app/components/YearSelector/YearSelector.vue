<script setup lang="ts">
// Types
import type { IYearSelectorProps } from './types/year-selector-props.type'

// Constants
import { $bp } from '../../constants/breakpoints'
import { YEAR_SELECTOR_DEFAULT_PROPS } from './constants/year-selector-default-props.constant'

// Composables
import { useSelectorDates } from '../MonthSelector/composables/useSelectorDates'

// Components
import type { INumberInputExpose } from '../Inputs/NumberInput/types/number-input-expose.type'

const props = withDefaults(defineProps<IYearSelectorProps>(), {
  ...getComponentProps('yearSelector'),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('yearSelector', props)
})

// Layout
const model = defineModel<Datetime>()
const yearInputEl = useTemplateRef<INumberInputExpose>('yearInputEl')
const isYearSelectorVisible = ref(false)
const isRangeChanged = refAutoReset(false, 300)

const inputElement = computed(() => yearInputEl.value?.getInputElement())

// Today and the model in the zone the selector is shown in, so around New Year
// the server and the hydrating browser show the same year
const { timeZone, dateObj, toDate } = useSelectorDates({ model, utc: () => props.utc })

/**
 * Internal value is used to navigate through years without changing the actual `model`
 */
const internalValue = ref(dateObj.value.year)

const yearOptions = computed(() => {
  const countOfYearsShown = 5

  return Array.from(Array.from({ length: countOfYearsShown }).keys()).map((_, idx) => {
    return internalValue.value - (Math.floor(countOfYearsShown / 2) - idx)
  })
})

// Increment / Decrement
let modifier: -1 | 1 = 1

// Advance immediately, then one year every 120 ms while the pointer is held.
const { pause, resume } = useIntervalFn(
  handleRangeChange,
  120,
  { immediate: false, immediateCallback: true },
)

function handleManualYearInputChange(year?: number | null | undefined) {
  if (isRangeChanged.value) {
    return
  }

  if (typeof year === 'number' && String(year).length === 4) {
    handleYearSelect(year)
  }
}

function handleRangeChange() {
  isRangeChanged.value = true
  internalValue.value += modifier
}

function startChange(_: PointerEvent, increment = true) {
  modifier = increment ? 1 : -1

  resume()
}

useEventListener('pointerup', pause)
useEventListener('pointercancel', pause)
useEventListener('blur', pause)
onScopeDispose(pause)
watch(isYearSelectorVisible, visible => {
  if (!visible) {
    pause()
  }
})

function sync() {
  pause()

  return (internalValue.value = toDate(model.value).year)
}

function handleYearSelect(year: number) {
  model.value = toDate(model.value).with({ year }).epochMilliseconds
  isYearSelectorVisible.value = false
}

function handleMouseWheel(ev: WheelEvent) {
  isRangeChanged.value = true

  if (ev.deltaY > 0) {
    internalValue.value++
  } else {
    internalValue.value--
  }

  ev.stopPropagation()
  ev.preventDefault()
}

// The shown year follows the model, and the browser's zone once the server's
// zone is no longer needed after hydration
watch(
  [model, timeZone],
  () => (internalValue.value = dateObj.value.year),
)

defineExpose({ sync })

const menuEl = useTemplateRef<HTMLDivElement>('menuEl')
useEventListener(menuEl, 'wheel', handleMouseWheel, { passive: false })

// Styles - container
const containerClass = computed(() => {
  return mergedProps.value?.ui?.containerClass?.({
    defaults: YEAR_SELECTOR_DEFAULT_PROPS.ui.containerClass(),
  })
})

const containerStyle = computed(() => {
  return mergedProps.value?.ui?.containerStyle?.()
})

// Styles - previous button
const previousBtnClass = computed(() => {
  return mergedProps.value?.ui?.previousBtnClass?.({
    defaults: YEAR_SELECTOR_DEFAULT_PROPS.ui.previousBtnClass(),
  })
})

const previousBtnStyle = computed(() => {
  return mergedProps.value?.ui?.previousBtnStyle?.()
})

// Styles - next button
const nextBtnClass = computed(() => {
  return mergedProps.value?.ui?.nextBtnClass?.({
    defaults: YEAR_SELECTOR_DEFAULT_PROPS.ui.nextBtnClass(),
  })
})

const nextBtnStyle = computed(() => {
  return mergedProps.value?.ui?.nextBtnStyle?.()
})

// Styles - menu container
const menuContainerClass = computed(() => {
  return mergedProps.value?.ui?.menuContainerClass?.({
    defaults: YEAR_SELECTOR_DEFAULT_PROPS.ui.menuContainerClass(),
  })
})

const menuContainerStyle = computed(() => {
  return mergedProps.value?.ui?.menuContainerStyle?.()
})

// Styles - year button
const yearBtnClass = computed(() => {
  return mergedProps.value?.ui?.yearBtnClass?.({
    defaults: YEAR_SELECTOR_DEFAULT_PROPS.ui.yearBtnClass(),
  })
})

const yearBtnStyle = computed(() => {
  return mergedProps.value?.ui?.yearBtnStyle?.()
})
</script>

<template>
  <div
    class="year-selector"
    :class="containerClass"
    :style="containerStyle"
  >
    <!-- Previous btn -->
    <Btn
      no-press-effect
      size="auto"
      icon="i-lucide:chevron-left"
      :aria-label="$t('dateSelectors.previousYear')"
      :class="previousBtnClass"
      :style="previousBtnStyle"
      @click="handleYearSelect(dateObj.year - 1)"
    />

    <!-- Year input -->
    <NumberInput
      ref="yearInputEl"
      :model-value="internalValue"
      no-grouping
      :step="null"
      prevent-focus-on-touch
      size="sm"
      class="w-16 grow"
      no-border
      :ui="{
        control: 'px-0 text-center text-[0.8125rem] focus:bg-surface',
        box: 'bg-transparent',
      }"
      @update:model-value="handleManualYearInputChange"
    />

    <!-- Next btn -->
    <Btn
      no-press-effect
      size="auto"
      icon="i-lucide:chevron-right"
      :aria-label="$t('dateSelectors.nextYear')"
      :class="nextBtnClass"
      :style="nextBtnStyle"
      @click="handleYearSelect(dateObj.year + 1)"
    />

    <!-- Year select menu -->
    <Menu
      v-model="isYearSelectorVisible"
      :target="inputElement"
      :fit="false"
      class="w-60"
      placement="bottom"
      :reference-target="$bp.isGreaterOrEqual('xm') ? referenceTarget : undefined"
      no-uplift
      @before-hide="sync"
    >
      <div
        ref="menuEl"
        :class="menuContainerClass"
        :style="menuContainerStyle"
      >
        <Btn
          no-press-effect
          tabindex="-1"
          size="xs"
          icon="i-lucide:chevron-up"
          class="text-ca"
          name="decrement"
          :aria-label="$t('dateSelectors.earlierYears')"
          :ripple="false"
          @pointerdown="startChange($event, false)"
          @mousedown.stop.prevent
        />

        <Btn
          v-for="year in yearOptions"
          :key="year"
          no-press-effect
          size="sm"
          tabindex="-1"
          name="year"
          :class="[
            { 'is-selected': dateObj.year === year },
            yearBtnClass,
          ]"
          :style="yearBtnStyle"
          @click="handleYearSelect(year)"
          @mousedown.stop.prevent
        >
          {{ year }}
        </Btn>

        <Btn
          no-press-effect
          tabindex="-1"
          size="xs"
          icon="i-lucide:chevron-down"
          class="text-ca"
          name="increment"
          :aria-label="$t('dateSelectors.laterYears')"
          :ripple="false"
          @pointerdown="startChange($event, true)"
          @mousedown.stop.prevent
        />
      </div>
    </Menu>
  </div>
</template>
