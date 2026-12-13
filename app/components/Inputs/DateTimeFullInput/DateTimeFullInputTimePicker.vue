<script setup lang="ts">
import { MaskedRange } from 'imask'
import type { FactoryOpts } from 'imask'

// Functions
import { getTimePeriod, parseTimeParts, toDisplayHour, toStoredHour } from '../functions/time-format'

const props = withDefaults(defineProps<{
  is12h?: boolean
  modelValue?: string

  /**
   * Whether to hide the `Now` / `Remove` actions
   */
  noControls?: boolean

  /**
   * Whether the wheels use the sizing of the calendar day cells – more, smaller items
   */
  denseWheels?: boolean
}>(), {
  is12h: false,
})

const emits = defineEmits<{
  (e: 'update:modelValue', val?: string): void
  (e: 'clear'): void
  (e: 'now'): void
}>()

// Utils
const { lastPointerDownEvent } = storeToRefs(useUIStore())

// Layout
const is12h = toRef(props, 'is12h')

const usedTouch = computed(() => {
  const pointerType = lastPointerDownEvent.value?.pointerType

  return !!pointerType && pointerType !== 'mouse'
})

// Options
const hourOptions = computed(() => {
  return is12h.value
    ? [...Array.from({ length: 12 }).keys()].map(val => String(val || 12).padStart(2, '0'))
    : [...Array.from({ length: 24 }).keys()].map(val => String(val).padStart(2, '0'))
})

const minuteOptions = computed(() => {
  return [...Array.from({ length: 60 }).keys()].map(val => String(val).padStart(2, '0'))
})

// Masks – only used by the touch friendly inputs
const maskHours = computed<FactoryOpts>(() => {
  return {
    mask: 'HH',
    lazy: false,
    blocks: {
      HH: {
        mask: MaskedRange,
        autofix: 'pad',
        placeholderChar: 'H',
        from: is12h.value ? 1 : 0,
        to: is12h.value ? 12 : 23,
        maxLength: 2,
      },
    },
  }
})

const maskMinutes = computed<FactoryOpts>(() => {
  return {
    mask: 'mm',
    lazy: false,
    blocks: {
      mm: {
        mask: MaskedRange,
        autofix: 'pad',
        placeholderChar: 'm',
        from: 0,
        to: 59,
        maxLength: 2,
      },
    },
  }
})

// Layout
const hourEl = useTemplateRef('hourEl')
const minuteEl = useTemplateRef('minuteEl')

// The wheels can match the size of the calendar day cells – 28px rows with a 14px font
const DENSE_WHEELS = { itemHeight: 28, maxVisible: 7 } as const

const wheelItemHeight = computed(() => props.denseWheels ? DENSE_WHEELS.itemHeight : undefined)
const wheelMaxVisible = computed(() => props.denseWheels ? DENSE_WHEELS.maxVisible : undefined)

const storedParts = computed(() => parseTimeParts(props.modelValue) ?? { hh: '00', mm: '00' })

const displayParts = computed(() => {
  return {
    hh: toDisplayHour(storedParts.value.hh, is12h.value),
    mm: storedParts.value.mm,
  }
})

const isAm = computed(() => getTimePeriod(storedParts.value.hh) === 'AM')

function setValue(val: string | null | undefined, type: 'h' | 'm') {
  if (typeof val !== 'string' || !/^\d{1,2}$/.test(val)) {
    return
  }

  const padded = val.padStart(2, '0')
  const { hh, mm } = storedParts.value

  emits(
    'update:modelValue',
    type === 'h'
      ? `${toStoredHour(padded, is12h.value, isAm.value)}:${mm}`
      : `${hh}:${padded}`,
  )
}

function setPeriod(nextIsAm: boolean) {
  const { hh, mm } = displayParts.value

  emits('update:modelValue', `${toStoredHour(hh, is12h.value, nextIsAm)}:${mm}`)
}

function sync() {
  nextTick(() => {
    hourEl.value?.sync()
    minuteEl.value?.sync()
  })
}

defineExpose({ sync })
</script>

<template>
  <div class="time-picker">
    <!-- Typing is faster than scrolling when there is no precise pointer -->
    <div
      v-if="usedTouch"
      class="flex flex-wrap gap-x-2 pt-1 pb-2"
    >
      <TextInput
        layout="regular"
        :model-value="displayParts.hh"
        class="flex-1"
        :mask="maskHours"
        :label="$t('general.hour', 2)"
        inputmode="decimal"
        :ui="{ control: 'w-full text-center' }"
        @update:model-value="setValue($event, 'h')"
      />
      <TextInput
        layout="regular"
        :model-value="displayParts.mm"
        class="flex-1"
        :mask="maskMinutes"
        :label="$t('general.minute', 2)"
        inputmode="decimal"
        :ui="{ control: 'w-full text-center' }"
        @update:model-value="setValue($event, 'm')"
      />
    </div>

    <div
      class="flex items-center justify-center gap-x-2"
      :class="denseWheels ? 'text-sm' : 'relative'"
      @mousedown.stop.prevent
    >
      <VerticalScrollPicker
        ref="hourEl"
        :model-value="displayParts.hh"
        class="flex-1"
        :items="hourOptions"
        :item-height="wheelItemHeight"
        :max-visible="wheelMaxVisible"
        @update:model-value="setValue($event, 'h')"
      />
      <VerticalScrollPicker
        ref="minuteEl"
        :model-value="displayParts.mm"
        class="flex-1"
        :items="minuteOptions"
        :item-height="wheelItemHeight"
        :max-visible="wheelMaxVisible"
        @update:model-value="setValue($event, 'm')"
      />

      <!-- AM / PM – the wheel pair stays centered on its own, the period sits next to it -->
      <div
        v-if="is12h"
        class="flex w-12 flex-col"
        :class="[!denseWheels && 'absolute left-full top-1/2 -translate-y-1/2 ml-2']"
      >
        <Btn
          no-press-effect
          size="sm"
          :ripple="false"
          @click="setPeriod(true)"
        >
          <template #label>
            <div
              class="font-mono transition-transform duration-200"
              :class="[
                !isAm ? 'font-thin' : 'font-bold',
                { 'scale-65': !isAm },
              ]"
            >
              {{ $t('general.am') }}
            </div>
          </template>
        </Btn>

        <Btn
          no-press-effect
          size="sm"
          :ripple="false"
          @click="setPeriod(false)"
        >
          <template #label>
            <div
              class="font-mono transition-transform duration-200"
              :class="[isAm ? 'font-thin scale-65' : 'font-bold']"
            >
              {{ $t('general.pm') }}
            </div>
          </template>
        </Btn>
      </div>
    </div>

    <!-- Actions -->
    <div
      v-if="!noControls"
      class="flex items-center justify-center gap-x-1 px-1 pt-2"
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
</template>
