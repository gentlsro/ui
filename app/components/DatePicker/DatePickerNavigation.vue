<script setup lang="ts">
// Types
import type { IDatePickerNavigationProps } from './types/datepicker-navigation-props.type'

// Theme
import { datePickerTheme } from './date-picker.theme'

const props = defineProps<IDatePickerNavigationProps>()
const emits = defineEmits<{
  navigate: [direction: number, unit: 'month' | 'year']
  year: [year: number]
}>()

// Utils
const { formatDate } = useDateUtils()
const theme = datePickerTheme()

// The server's zone while hydrating its text, then the browser's
const timeZone = useDisplayTimeZone()

// Layout
const view = defineModel<'days' | 'months' | 'years'>('view', { default: 'days' })

// Year
// The server cannot match `(pointer: coarse)`, so a hydrating picker keeps the
// server's year input until mounted. One created later matches at once, so a
// touch dialog never shows the input first
const isCoarsePointer = useMediaQuery('(pointer: coarse)')
const isHydrated = ref(!tryUseNuxtApp()?.isHydrating)
const isTouch = computed(() => isHydrated.value && isCoarsePointer.value)

onMounted(() => isHydrated.value = true)

const yearInput = useTemplateRef('yearInput')
onClickOutside(yearInput, () => yearInput.value?.blur())

const year = computed(() => (toPlainDate(props.modelValue, { utc: props.utc }) ?? today(props.utc ? 'UTC' : undefined)).year)
const yearDraft = ref(String(year.value))

watch(year, value => yearDraft.value = String(value))

function inputYear(event: Event) {
  yearDraft.value = (event.target as HTMLInputElement).value

  if (/^[1-9]\d{3}$/.test(yearDraft.value)) {
    emits('year', Number(yearDraft.value))
  }
}

function finishYear() {
  yearDraft.value = String(year.value)
  view.value = 'days'
  yearInput.value?.blur()
}
</script>

<template>
  <div
    data-slot="nav"
    :class="theme.nav({ class: ui?.nav })"
  >
    <!-- Month controls -->
    <div class="flex min-w-0 grow items-center">
      <!-- Previous -->
      <Btn
        no-press-effect
        size="auto"
        :class="theme.navBtn({ class: ui?.navBtn })"
        icon="i-lucide:chevron-left size-5"
        :aria-label="$t('dateSelectors.previousMonth')"
        data-picker-previous-month
        @click="$emit('navigate', -1, 'month')"
      />

      <!-- Label -->
      <Btn
        no-press-effect
        size="sm"
        no-uppercase
        data-slot="month"
        :class="theme.month({ class: ui?.month })"
        :label="formatDate(modelValue, utc ? 'utcMonth' : 'month', timeZone)"
        :aria-pressed="view === 'months'"
        data-picker-months
        @click="view = view === 'months' ? 'days' : 'months'"
      />

      <!-- Next -->
      <Btn
        no-press-effect
        size="auto"
        :class="theme.navBtn({ class: ui?.navBtn })"
        icon="i-lucide:chevron-right size-5"
        :aria-label="$t('dateSelectors.nextMonth')"
        data-picker-next-month
        @click="$emit('navigate', 1, 'month')"
      />
    </div>

    <!-- Year controls -->
    <div class="flex shrink-0 items-center">
      <!-- Previous -->
      <Btn
        no-press-effect
        size="auto"
        :class="theme.navBtn({ class: ui?.navBtn })"
        icon="i-lucide:chevron-left size-5"
        :aria-label="$t('dateSelectors.previousYear')"
        data-picker-previous
        @click="$emit('navigate', -1, 'year')"
      />

      <Btn
        v-if="isTouch"
        no-press-effect
        size="auto"
        class="h-8 w-16 p-0"
        :label="String(year)"
        :aria-label="`${$t('dateSelectors.year')} ${year}`"
        :aria-expanded="view === 'years'"
        data-picker-years
        @mousedown.prevent
        @click="view = view === 'years' ? 'days' : 'years'"
      />

      <!-- Desktop year input -->
      <input
        v-else
        ref="yearInput"
        :value="yearDraft"
        type="text"
        inputmode="numeric"
        maxlength="4"
        :aria-label="$t('dateSelectors.year')"
        :aria-expanded="view === 'years'"
        data-slot="year"
        data-focusable
        :class="theme.year({ class: ui?.year })"
        data-picker-years
        @mousedown.stop
        @focus="view = 'years'"
        @click="view = 'years'"
        @input="inputYear"
        @blur="yearDraft = String(year)"
        @keydown.enter.stop.prevent="finishYear"
        @keydown.esc.stop.prevent="finishYear"
      >

      <!-- Next -->
      <Btn
        no-press-effect
        size="auto"
        :class="theme.navBtn({ class: ui?.navBtn })"
        icon="i-lucide:chevron-right size-5"
        :aria-label="$t('dateSelectors.nextYear')"
        data-picker-next
        @click="$emit('navigate', 1, 'year')"
      />
    </div>
  </div>
</template>
