<script setup lang="ts">
// Types
import type { ITabsProps } from '../../Tabs/types/tabs-props.type'
import type { IDateTimeFullInputProps } from './types/date-time-full-input-props.type'

const props = withDefaults(defineProps<{
  allowedDays?: IDateTimeFullInputProps['allowedDays']
  dateValue?: string
  disabledDays?: IDateTimeFullInputProps['disabledDays']
  is12h?: boolean
  isCompact?: boolean
  timeValue?: string
  utc?: boolean
}>(), {
  is12h: false,
  isCompact: false,
})

const emits = defineEmits<{
  (e: 'apply'): void
  (e: 'clear'): void
  (e: 'now'): void
  (e: 'update:dateValue', val?: string): void
  (e: 'update:timeValue', val?: string): void
}>()

// Layout
const activePane = ref('date')
const datePickerEl = useTemplateRef<{ sync: () => void, focus: () => void }>('datePickerEl')

const datePickerProps = computed(() => ({
  allowedDays: props.allowedDays,
  disabledDays: props.disabledDays,
  modelValue: props.dateValue,
  utc: props.utc,
}))

const timePickerProps = computed(() => ({
  is12h: props.is12h,
  modelValue: props.timeValue,
}))

// The calendar lives in a cached tab, so it has to catch up when it comes back
watch(activePane, pane => {
  if (pane === 'date') {
    nextTick(() => datePickerEl.value?.sync())
  }
})

// The calendar is the tallest pane – the time pane keeps its height, so the dialog does not resize
const calendarEl = useTemplateRef<HTMLElement>('calendarEl')
const calendarHeight = ref<number>()

useResizeObserver(calendarEl, ([entry]) => {
  // The observer reports a zero height while the calendar is unmounted, which would drop the min-height
  const height = entry?.borderBoxSize?.[0]?.blockSize ?? entry?.contentRect.height

  if (height) {
    calendarHeight.value = height
  }
})

const timePaneStyle = computed(() => {
  return calendarHeight.value ? { minHeight: `${calendarHeight.value}px` } : undefined
})

const tabsUi: ITabsProps['ui'] = { base: 'gap-0 px-1 pt-2 pb-1', list: 'px-1' }

// Classes ~ both tabs of the narrow picker keep the calendar's width, so the dialog does not resize between them
const PANE_CLASS = 'datetime-full-picker__pane flex flex-col pt-2'
const COMPACT_PANE_CLASS = 'w-[min(90vw,400px)] max-w-full'
const TITLE_CLASS = 'datetime-full-picker__title px-3 pt-2 pb-1 font-bold'

defineExpose({
  sync: () => datePickerEl.value?.sync(),

  /** Moves the keyboard focus into the calendar (on its tab on a narrow viewport) */
  focusCalendar: () => {
    activePane.value = 'date'
    nextTick(() => datePickerEl.value?.focus())
  },
  showPane: (pane: string) => {
    activePane.value = pane
  },
})
</script>

<template>
  <div
    v-if="isCompact"
    data-slot="datetime-full-picker"
    data-layout="compact"
    class="datetime-full-picker__compact relative"
  >
    <!-- The picker is a dialog on a narrow viewport, so the panes become tabs -->
    <!-- The dialog is closed explicitly – unlike on a desktop the picking continues in the other pane -->
    <div class="absolute top-2 right-2 z-1">
      <Btn
        class="datetime-full-picker__apply bg-primary text-on-primary"
        :label="$t('general.apply')"
        size="sm"
        no-uppercase
        no-dim
        @click="emits('apply')"
      />
    </div>

    <Tabs
      v-model="activePane"
      :keep-alive-props="{}"
      :ui="tabsUi"
    >
      <Tab
        name="date"
        icon="i-lucide:calendar"
        :label="$t('dataType.date')"
      >
        <div
          ref="calendarEl"
          :class="[PANE_CLASS, COMPACT_PANE_CLASS]"
        >
          <DatePicker
            ref="datePickerEl"
            v-bind="datePickerProps"
            no-controls
            class="rounded-custom"
            @update:model-value="emits('update:dateValue', $event)"
          />
        </div>
      </Tab>

      <Tab
        name="time"
        icon="i-lucide:clock"
        :label="$t('dataType.time')"
      >
        <div
          class="justify-center bg-surface"
          :class="[PANE_CLASS, COMPACT_PANE_CLASS]"
          :style="timePaneStyle"
        >
          <DateTimeFullInputTimePicker
            v-bind="timePickerProps"
            no-controls
            class="mx-auto w-50"
            @clear="emits('clear')"
            @now="emits('now')"
            @update:model-value="emits('update:timeValue', $event)"
          />
        </div>
      </Tab>
    </Tabs>

    <!-- The actions are shared by both panes -->
    <div
      data-slot="footer"
      class="datetime-full-picker__footer flex items-center justify-end gap-x-1 border-t border-line-soft px-2 py-1"
    >
      <Btn
        icon="i-lucide:eraser"
        :label="$t('general.remove')"
        size="sm"
        class="text-danger"
        no-uppercase
        @click="emits('clear')"
      />

      <Btn
        icon="i-lucide:clock"
        :label="$t('general.now')"
        size="sm"
        no-uppercase
        @click="emits('now')"
      />
    </div>
  </div>

  <div
    v-else
    data-slot="datetime-full-picker"
    class="datetime-full-picker flex items-stretch"
  >
    <!-- Desktop: both panes next to each other -->
    <section :class="PANE_CLASS">
      <div :class="TITLE_CLASS">
        {{ $t('dataType.date') }}
      </div>

      <!-- Keep the field focused so the caret can move onto the time -->
      <DatePicker
        ref="datePickerEl"
        v-bind="datePickerProps"
        no-controls
        @mousedown.stop.prevent
        @update:model-value="emits('update:dateValue', $event)"
      >
        <!-- The actions replace the `Today` button of the date picker -->
        <template #controls>
          <div class="ml-auto flex items-center gap-x-1">
            <Btn
              icon="i-lucide:eraser"
              :label="$t('general.remove')"
              size="sm"
              class="text-danger"
              no-uppercase
              @click="emits('clear')"
            />

            <Btn
              icon="i-lucide:clock"
              :label="$t('general.now')"
              size="sm"
              no-uppercase
              @click="emits('now')"
            />
          </div>
        </template>
      </DatePicker>
    </section>

    <section
      class="w-45 border-l border-line"
      :class="PANE_CLASS"
    >
      <div :class="TITLE_CLASS">
        {{ $t('dataType.time') }}
      </div>

      <DateTimeFullInputTimePicker
        v-bind="timePickerProps"
        no-controls
        dense-wheels
        class="grow bg-surface p-2"
        @clear="emits('clear')"
        @now="emits('now')"
        @update:model-value="emits('update:timeValue', $event)"
      />
    </section>
  </div>
</template>
