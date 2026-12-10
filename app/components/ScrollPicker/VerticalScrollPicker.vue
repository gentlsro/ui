<script setup lang="ts" vapor>
import { bindScrollPicker } from '@ui-sdk/core'
import type { CSSProperties } from 'vue'

// Types
import type { IVerticalScrollPickerProps } from './types/vertical-scroll-picker-props.type'

const props = withDefaults(defineProps<IVerticalScrollPickerProps>(), {
  maxVisible: 5,
  itemHeight: 40,
  itemKey: 'id',
  itemLabel: 'label',
})

const emits = defineEmits<{
  (e: 'update:modelValue', val: any): void
}>()

const items = computed(() => props.items ?? [])
const scrollEl = useTemplateRef<HTMLElement>('scrollEl')
const listId = useId()

const overscan = computed(() => Math.floor(props.maxVisible / 2))

const containerStyle = computed<CSSProperties>(() => {
  return {
    '--item-height': `${props.itemHeight}px`,
    '--frame-height': `${props.maxVisible * props.itemHeight}px`,
  }
})

const spacerStyle = computed<CSSProperties>(() => {
  return { height: `${overscan.value * props.itemHeight}px` }
})

const selectedIndex = computed(() => items.value.findIndex(item => item === props.modelValue))

let lastEmitted: unknown
let followTimer: ReturnType<typeof setTimeout> | undefined
let isFollowing = false

function select(index: number) {
  const value = items.value[index]

  if (!isNil(value) && value !== props.modelValue) {
    lastEmitted = value
    emits('update:modelValue', value)
  }
}

/**
 * A value set from outside (typed in the field) scrolls the list there smoothly. The picker's rest timer can end
 * that scroll early when the frames come slowly, and the rest of it then reads as the user's: the options it passes
 * must not be emitted. A selection the scroll makes counts again once the scroll ends (or after a second)
 */
function startFollowing(duration = 1000) {
  clearTimeout(followTimer)
  isFollowing = true
  followTimer = setTimeout(stopFollowing, duration)
}

function stopFollowing() {
  clearTimeout(followTimer)
  isFollowing = false
}

watch(() => props.modelValue, value => {
  if (value === lastEmitted) {
    return
  }

  startFollowing()
})

function handleSelect(index: number, { event }: { event?: Event }) {
  if (isFollowing && event?.type === 'scroll') {
    return
  }

  select(index)
}

// A press, a wheel or a key on the list is the user's: it ends the follow at once
function handleUserInput() {
  stopFollowing()
}

/**
 * `@ui-sdk/core`'s scroll picker: a scroll, a mouse drag or a flick selects the
 * option passing the centre and settles on the nearest one; a value selected
 * from outside (a click, a key, the model) scrolls there smoothly, as it
 * follows `aria-selected`
 */
let unbind: (() => void) | undefined

function bind() {
  unbind?.()
  unbind = scrollEl.value ? bindScrollPicker(scrollEl.value, { onSelect: handleSelect }) : undefined
}

// Re-center without emitting a spurious selection when geometry props change at runtime
watch([() => props.itemHeight, () => props.maxVisible], () => {
  startFollowing(300)
}, { flush: 'sync' })

watch([() => props.itemHeight, () => props.maxVisible], () => {
  bind()
}, { flush: 'post' })

onMounted(bind)
onActivated(bind)
onDeactivated(() => unbind?.())
onBeforeUnmount(() => {
  unbind?.()
  stopFollowing()
})

// Arrow keys, Home and End select through the list (the picker handles Page Up and Page Down)
function handleKeydown(ev: KeyboardEvent) {
  const last = items.value.length - 1
  const current = selectedIndex.value
  const next = { ArrowDown: current + 1, ArrowUp: current - 1, Home: 0, End: last }[ev.key]

  if (next !== undefined) {
    ev.preventDefault()
    select(Math.min(Math.max(next, 0), last))
  }
}

defineExpose({
  // Centres the selected value again at once, like after the picker was shown
  sync: () => nextTick(bind),
})
</script>

<template>
  <div
    class="scroll-picker"
    :style="containerStyle"
  >
    <div
      v-if="title"
      :id="`${listId}-title`"
      class="scroll-picker__title"
    >
      {{ title }}
    </div>

    <div class="scroll-picker__frame">
      <div
        ref="scrollEl"
        role="listbox"
        tabindex="0"
        aria-orientation="vertical"
        :aria-labelledby="title ? `${listId}-title` : undefined"
        :aria-activedescendant="selectedIndex >= 0 ? `${listId}-${selectedIndex}` : undefined"
        class="scroll-picker__scroller hide-scrollbar"
        @keydown="handleUserInput(); handleKeydown($event)"
        @pointerdown="handleUserInput"
        @wheel.passive="handleUserInput"
        @touchstart.passive="handleUserInput"
        @scrollend="isFollowing && stopFollowing()"
      >
        <div
          class="scroll-picker__spacer"
          :style="spacerStyle"
        />

        <div
          v-for="(item, index) in items"
          :id="`${listId}-${index}`"
          :key="index"
          role="option"
          :aria-selected="index === selectedIndex"
          class="scroll-picker__item"
          @click="select(index)"
        >
          {{ item }}
        </div>

        <div
          class="scroll-picker__spacer"
          :style="spacerStyle"
        />
      </div>

      <div class="scroll-picker__indicator" />
      <div class="scroll-picker__shade scroll-picker__shade--top" />
      <div class="scroll-picker__shade scroll-picker__shade--bottom" />
    </div>
  </div>
</template>

<style lang="scss" scoped>
.scroll-picker {
  display: flex;
  flex-direction: column;
  min-width: 0;

  &__title {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    height: 2rem;
    padding-inline: 0.5rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__frame {
    position: relative;
    height: var(--frame-height);
    overflow: hidden;
    border: 1px solid light-dark(rgb(var(--color-border-rgb, 212 212 212)), rgb(var(--color-border-rgb, 82 82 82)));
    border-radius: var(--radius-custom);
  }

  &__scroller {
    height: 100%;
    overflow-y: auto;
    user-select: none;

    cursor: grab;
    scroll-snap-type: y mandatory;
    outline: none;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }

  &__scroller:active {
    cursor: grabbing;
  }

  &__scroller:focus-visible + &__indicator {
    border-color: var(--color-primary);
  }

  &__item {
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace;

    height: var(--item-height);
    scroll-snap-align: center;
  }

  &__indicator {
    position: absolute;
    left: 0;
    width: 100%;
    border-block: 2px solid
      light-dark(rgb(var(--color-border-rgb, 212 212 212)), rgb(var(--color-border-rgb, 82 82 82)));
    pointer-events: none;

    top: 50%;
    height: var(--item-height);
    transform: translateY(-50%);
  }

  &__shade {
    position: absolute;
    left: 0;
    width: 100%;
    height: calc(50% - var(--item-height) / 2);
    background-color: rgb(255 255 255 / 0.8);
    pointer-events: none;

    &--top {
      top: 0;
      border-top-left-radius: 0.5rem;
      border-top-right-radius: 0.5rem;
    }

    &--bottom {
      bottom: 0;
      border-bottom-left-radius: 0.5rem;
      border-bottom-right-radius: 0.5rem;
    }
  }
}

.dark .scroll-picker__shade {
  background-color: color-mix(in srgb, var(--color-darker) 90%, transparent);
}
</style>
