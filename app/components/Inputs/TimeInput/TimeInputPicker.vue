<script setup lang="ts">
import { MaskedRange } from 'imask'
import type { FactoryOpts } from 'imask'

// Types
import type { ITimeInputPickerProps } from './types/time-input-picker-props.type'

// Functions
import { toDisplayHour } from '../functions/time-format'

const props = defineProps<ITimeInputPickerProps>()
const emits = defineEmits<{
  (e: 'update:used-touch', val: boolean): void
  (e: 'update:is-am', val: boolean): void
  (e: 'update:prevent-next-is-am-change', val: boolean): void
  (e: 'hide'): void
}>()

// Utils
const { lastPointerDownEvent } = storeToRefs(useUIStore())

// Layout
const model = defineModel<any>()

// Options
const minuteOptions = computed(() =>
  [...Array.from({ length: 60 }).keys()].map(val => String(val).padStart(2, '0')),
)
const hourOptions = computed(() =>
  props.is12h
    ? [...Array.from({ length: 12 }).keys()].map(val => String(val || 12).padStart(2, '0'))
    : [...Array.from({ length: 24 }).keys()].map(val => String(val).padStart(2, '0')),
)

// Masks
const maskHours = computed<FactoryOpts>(() => {
  return {
    mask: 'HH',
    lazy: false,
    blocks: {
      HH: {
        mask: MaskedRange,
        autofix: 'pad',
        placeholderChar: 'H',
        from: props.is12h ? 1 : 0,
        to: props.is12h ? 12 : 23,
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
const menuProxyEl = useTemplateRef('menuProxyEl')
const hourEl = useTemplateRef('hourEl')
const minuteEl = useTemplateRef('minuteEl')
const isPickerActive = ref(false)

const isAm = computed({
  get: () => props.isAm,
  set: value => emits('update:is-am', value),
})

const preventNextIsAmChange = computed({
  get: () => props.preventNextIsAmChange,
  set: value => emits('update:prevent-next-is-am-change', value),
})

const usedTouch = computed(() => {
  const pointerType = lastPointerDownEvent.value?.pointerType

  return !!pointerType && pointerType !== 'mouse'
})

const storedTime = computed(() => {
  const candidate = typeof model.value === 'string' ? model.value : props.modelValueLocalized

  return /^\d{2}:\d{2}$/.test(candidate ?? '')
    ? candidate!
    : (props.modelValueLocalized || '12:00')
})

function toPickerHour(hh: string) {
  return toDisplayHour(hh, props.is12h)
}

const localizedTimeParts = computed(() => {
  const [hh = '12', mm = '00'] = storedTime.value.split(':')

  return {
    hh: toPickerHour(hh),
    mm: mm.padStart(2, '0'),
  }
})

/** What is typed replaces the number; the field places its caret on the same click first */
function selectTyped({ target }: MouseEvent) {
  if (target instanceof HTMLInputElement) {
    setTimeout(() => target.select())
  }
}

/** A typed number is written on blur, which a tap on a wheel does not cause everywhere (Safari) */
function commitTyped() {
  if (usedTouch.value && document.activeElement instanceof HTMLInputElement) {
    document.activeElement.blur()
  }
}

function handlePickerHide() {
  isPickerActive.value = false
  emits('hide')
}

function setValue(val: string | undefined | null, type: 'h' | 'm' | 'both') {
  if (typeof val !== 'string') {
    return
  }

  if (type === 'both') {
    const [hh = '12', mm = '00'] = val.split(':')

    preventNextIsAmChange.value = true
    isAm.value = +hh < 12
    model.value = `${toPickerHour(hh)}:${mm.padStart(2, '0')}`

    return
  }

  if (!/^\d{1,2}$/.test(val)) {
    return
  }

  const padded = val.padStart(2, '0')
  const { hh, mm } = localizedTimeParts.value

  model.value = type === 'h'
    ? `${padded}:${mm}`
    : `${hh}:${padded}`
}

function setPeriod(nextIsAm: boolean) {
  const { hh, mm } = localizedTimeParts.value

  preventNextIsAmChange.value = false
  isAm.value = nextIsAm
  model.value = `${hh}:${mm}`
}

function syncInternalValueWithPicker() {
  nextTick(() => {
    hourEl.value?.sync()
    minuteEl.value?.sync()
  })
}

watch(storedTime, () => {
  syncInternalValueWithPicker()
})

watch(isPickerActive, isActive => {
  if (isActive) {
    syncInternalValueWithPicker()
  }
})

defineExpose({
  show: () => menuProxyEl.value?.show(),
  hide: () => menuProxyEl.value?.hide(),
  sync: () => syncInternalValueWithPicker(),
  getMenuEl: () => menuProxyEl.value,
})
</script>

<template>
  <MenuProxy
    ref="menuProxyEl"
    v-model="isPickerActive"
    manual
    class="h-auto! w-80 max-w-80! min-w-60!"
    :ui="{ content: 'gap-2 p-2 text-sm' }"
    position="top"
    placement="bottom-start"
    :reference-target
    :ignore-click-outside
    no-uplift
    @hide="handlePickerHide"
  >
    <!-- Header -->
    <template
      v-if="usedTouch"
      #header
    >
      <div
        class="flex flex-wrap items-center gap-x-2 px-1 py-2"
        @click="selectTyped"
      >
        <TextInput
          layout="regular"
          :model-value="localizedTimeParts.hh"
          class="min-w-0 flex-1"
          :mask="maskHours"
          :label="$t('general.hour', 2)"
          inputmode="decimal"
          emit-on-blur
          :ui="{ control: 'w-full text-center' }"
          @update:model-value="setValue($event, 'h')"
        />
        <TextInput
          layout="regular"
          :model-value="localizedTimeParts.mm"
          class="min-w-0 flex-1"
          :mask="maskMinutes"
          :label="$t('general.minute', 2)"
          inputmode="decimal"
          emit-on-blur
          :ui="{ control: 'w-full text-center' }"
          @update:model-value="setValue($event, 'm')"
        />
      </div>
    </template>

    <!-- The touch fields already label each wheel. Keep the hidden titles as listbox names. -->
    <div
      class="flex items-center justify-center gap-x-2"
      :class="{ '[&_[data-slot=wheel-title]]:hidden!': usedTouch }"
      @mousedown.stop.prevent
      @pointerdown="commitTyped"
    >
      <VerticalScrollPicker
        ref="hourEl"
        :title="$t('general.hour', 1)"
        :model-value="localizedTimeParts.hh"
        class="flex-1"
        :items="hourOptions"
        @update:model-value="setValue($event, 'h')"
      />
      <VerticalScrollPicker
        ref="minuteEl"
        :title="$t('general.minute', 1)"
        :model-value="localizedTimeParts.mm"
        class="flex-1"
        :items="minuteOptions"
        @update:model-value="setValue($event, 'm')"
      />

      <!-- AM/PM -->
      <div
        v-if="is12h"
        class="flex w-12 flex-col"
        :class="{ 'pt-8': !usedTouch }"
      >
        <Btn
          no-press-effect
          size="sm"
          :ripple="false"
          @click="setPeriod(true)"
        >
          <template #label>
            <div
              class="font-mono text-sm transition-transform duration-200"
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
              class="font-mono text-sm transition-transform duration-200"
              :class="[isAm ? 'font-thin scale-65' : 'font-bold']"
            >
              {{ $t('general.pm') }}
            </div>
          </template>
        </Btn>
      </div>
    </div>

    <!-- Shortcuts -->
    <slot name="shortcuts">
      <div
        v-if="shortcuts?.length"
        data-slot="shortcuts"
        class="flex min-w-0 flex-col gap-1 pt-2"
        @pointerdown="commitTyped"
      >
        <span class="px-1 text-xs text-muted">{{ $t('general.shortcuts') }}</span>
        <HorizontalScroller
          arrows="inside"
          class="h-8 rounded-custom bg-surface"
          :ui="{
            contentClass: ({ defaults }) => `${defaults.base} items-center justify-between gap-1 px-1`,
            arrowClass: () => 'w-6! bg-surface [&>button]:text-muted',
          }"
        >
          <button
            v-for="(shortcut, idx) in shortcuts"
            :key="idx"
            type="button"
            class="shrink-0 cursor-pointer rounded-sm focus-visible:focus-ring-inset"
            @click="setValue(shortcut.value, 'both')"
          >
            <Chip
              :label="shortcut.label"
              center
              :ui="{ base: 'h-5 min-w-[3.375rem] rounded-sm border-line bg-transparent text-muted', label: 'font-normal' }"
            />
          </button>
        </HorizontalScroller>
      </div>
    </slot>
  </MenuProxy>
</template>
