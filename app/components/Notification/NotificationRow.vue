<script setup lang="ts">
// Types
import type { INotificationRowProps } from './types/notification-row-props.type'

// Theme
import { notificationRowTheme } from './notification.theme'

const props = withDefaults(defineProps<INotificationRowProps>(), {
  ...getComponentProps('notificationRow'),
})

const emits = defineEmits<{
  (e: 'hide'): void
}>()

// Utils
const mergedProps = computed(() => getComponentMergedProps('notificationRow', props))

const STEP = 25
const DEFAULT_TIMEOUT = 3000
const TIMEOUT = (props.notification.timeout ?? DEFAULT_TIMEOUT) / STEP

// A timeout of 0 (or less) keeps the notification until it is closed
const hasTimeout = TIMEOUT > 0
const canCountDown = !props.noClose && hasTimeout

// Layout
const notificationEl = useTemplateRef<HTMLDivElement>('notificationEl')
const isHovered = ref(false)
const isFocused = ref(false)
const isPausedByForce = ref(false)
const isPaused = computed(() => !canCountDown || isHovered.value || isFocused.value || isPausedByForce.value)

const icon = computed(() => {
  switch (props.notification.type) {
    case 'warning':
      return 'i-material-symbols:warning-rounded'
    case 'positive':
      return 'i-material-symbols:check-circle-rounded'
    case 'negative':
      return 'i-material-symbols:cancel-rounded'
    default:
      return 'i-lucide:info'
  }
})

const subtitleArr = computed(() => {
  if (!props.notification.subtitle) {
    return null
  }

  const lines = (Array.isArray(props.notification.subtitle)
    ? props.notification.subtitle
    : [props.notification.subtitle]).filter(Boolean)

  return lines.length ? lines : null
})

const { reset, pause, resume, counter } = useInterval(STEP, {
  controls: true,
  immediate: canCountDown,
  callback(count) {
    if (isPaused.value) {
      return
    }

    if (count >= TIMEOUT) {
      if (!notificationEl.value) {
        handleHide()

        return
      }

      const { width } = notificationEl.value.getBoundingClientRect()
      notificationEl.value.style.width = `${width}px`
      handleHide()
    }
  },
})

watch(isPaused, paused => {
  if (paused) {
    pause()
  } else {
    resume()
  }
})

function handleFocusOut(ev: FocusEvent) {
  if (!notificationEl.value?.contains(ev.relatedTarget as Node | null)) {
    isFocused.value = false
  }
}

function handleHide() {
  isPausedByForce.value = true

  pause()
  emits('hide')
}

// Counter
const counterEl = useTemplateRef<HTMLSpanElement>('counterEl')

// Animations
function removeAnimation() {
  counterEl.value?.removeAttribute('data-bounce')
  counterEl.value?.removeEventListener('animationend', removeAnimation)
}

function bounce() {
  counterEl.value?.addEventListener('animationend', removeAnimation)
  counterEl.value?.setAttribute('data-bounce', '')
}

// Reset timeout on notification counter change
const notificationCounter = toRef(props.notification, 'counter')

watch(notificationCounter, async () => {
  if (hasTimeout) {
    reset()

    if (isPaused.value) {
      pause()
    }
  }

  bounce()
})

const progress = computed(() => {
  return hasTimeout
    ? `${Math.round(((TIMEOUT - counter.value) / TIMEOUT) * 100)}%`
    : '100%'
})

// Styles
const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = notificationRowTheme({ type: props.notification.type, hasSubtitle: !!subtitleArr.value })

  return {
    base: theme.base({ class: own?.base }),
    titleRow: theme.titleRow({ class: own?.titleRow }),
    icon: theme.icon({ class: [props.notification.icon || icon.value, own?.icon] }),
    title: theme.title({ class: own?.title }),
    titleText: theme.titleText({ class: own?.titleText }),
    close: theme.close({ class: own?.close }),
    subtitle: theme.subtitle({ class: own?.subtitle }),
    subtitleItem: theme.subtitleItem({ class: own?.subtitleItem }),
    progress: theme.progress({ class: own?.progress }),
    progressBar: theme.progressBar({ class: own?.progressBar }),
    counter: theme.counter({ class: own?.counter }),
  }
})
</script>

<template>
  <div
    ref="notificationEl"
    data-slot="notification"
    :data-type="notification.type"
    :class="ui.base"
    :style="{ '--progress': progress }"
    data-cy="notification-row"
    @mouseenter="isHovered = true"
    @mouseleave="isHovered = false"
    @focusin="isFocused = true"
    @focusout="handleFocusOut"
  >
    <slot name="before" />

    <!-- Header & content row -->
    <div
      data-slot="title-row"
      :class="ui.titleRow"
    >
      <!-- Icon -->
      <div
        data-slot="icon"
        aria-hidden="true"
        :class="ui.icon"
      />

      <!-- Title & subtitle -->
      <div
        data-slot="title"
        :class="ui.title"
      >
        <p
          data-slot="title-text"
          :class="ui.titleText"
        >
          {{ notification.title }}
        </p>

        <!-- Single-line subtitle (plain subheader aligned directly under title) -->
        <p
          v-if="subtitleArr && subtitleArr.length === 1"
          data-slot="subtitle"
          :class="ui.subtitle"
        >
          {{ subtitleArr[0] }}
        </p>

        <!-- Multi-line subtitle list -->
        <ul
          v-else-if="subtitleArr && subtitleArr.length > 1"
          data-slot="subtitle"
          class="mt-0.5 flex list-disc flex-col gap-0.5 pl-4"
          :class="ui.subtitle"
        >
          <li
            v-for="(subtitle, idx) in subtitleArr"
            :key="idx"
            data-slot="subtitle-item"
            :class="ui.subtitleItem"
          >
            {{ subtitle }}
          </li>
        </ul>
      </div>

      <!-- Close button -->
      <Btn
        v-if="!noClose"
        preset="CLOSE"
        :aria-label="$t('general.close')"
        data-slot="close"
        :class="ui.close"
        size="xs"
        round
        data-cy="close-notification"
        @click="handleHide"
      />
    </div>

    <div
      v-if="notification.componentBelow"
      class="pl-7.5"
    >
      <Component
        :is="notification.componentBelow.component"
        :notification
        v-bind="notification.componentBelow?.props"
      />
    </div>

    <!-- Bottom countdown bar -->
    <div
      v-if="canCountDown"
      data-slot="progress"
      aria-hidden="true"
      :class="ui.progress"
    >
      <div
        :class="ui.progressBar"
        :style="{ width: progress }"
      />
    </div>

    <!-- Counter -->
    <span
      v-if="notificationCounter && notificationCounter > 1"
      ref="counterEl"
      data-slot="counter"
      :class="ui.counter"
    >
      {{ notificationCounter }}
    </span>
  </div>
</template>

<style scoped>
[data-slot='counter'][data-bounce] {
  animation: notification-bounce 100ms ease-in-out 0s 2 alternate forwards;
}

@keyframes notification-bounce {
  0% {
    transform: scale(1);
  }

  100% {
    transform: scale(1.15);
  }
}
</style>
