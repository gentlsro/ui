<script setup lang="ts" vapor>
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
const isPausedByForce = ref(false)

const icon = computed(() => {
  switch (props.notification.type) {
    case 'warning':
      return 'i-fluent:warning-24-filled'
    case 'info':
      return 'i-proicons:info'
    case 'positive':
      return 'i-ep:success-filled'
    case 'negative':
      return 'i-octicon:x-circle-fill-24'
    default:
      return 'i-bi:info-lg'
  }
})

const subtitleArr = computed(() => {
  if (!props.notification.subtitle) {
    return null
  }

  return Array.isArray(props.notification.subtitle)
    ? props.notification.subtitle
    : [props.notification.subtitle]
})

const { reset, pause, resume, counter } = useInterval(STEP, {
  controls: true,
  immediate: canCountDown,
  callback(count) {
    if (count >= TIMEOUT) {
      if (!notificationEl.value) {
        handleHide()

        return
      }

      const { width } = notificationEl.value!.getBoundingClientRect()
      notificationEl.value!.style.width = `${width}px`
      handleHide()
    }
  },
})

function handleResume() {
  if (canCountDown && !isPausedByForce.value) {
    resume()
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
  const theme = notificationRowTheme({ type: props.notification.type, hasSubtitle: !!props.notification.subtitle })

  return {
    base: theme.base({ class: own?.base }),
    titleRow: theme.titleRow({ class: own?.titleRow }),
    icon: theme.icon({ class: [props.notification.icon || icon.value, own?.icon] }),
    title: theme.title({ class: own?.title }),
    titleText: theme.titleText({ class: own?.titleText }),
    close: theme.close({ class: own?.close }),
    subtitle: theme.subtitle({ class: own?.subtitle }),
    subtitleItem: theme.subtitleItem({ class: own?.subtitleItem }),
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
    @mouseenter="canCountDown && pause()"
    @mouseleave="handleResume()"
    @focusin="canCountDown && pause()"
    @focusout="!notificationEl?.contains($event.relatedTarget as Node) && handleResume()"
  >
    <slot name="before" />

    <!-- Title row -->
    <div
      data-slot="title-row"
      :class="ui.titleRow"
    >
      <!-- Icon -->
      <div
        data-slot="icon"
        :class="ui.icon"
      />

      <!-- Title -->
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
      </div>

      <!-- Close button -->
      <Btn
        v-if="!noClose"
        preset="CLOSE"
        :aria-label="$t('general.close')"
        data-slot="close"
        :class="ui.close"
        size="sm"
        data-cy="close-notification"
        @click="handleHide"
      />
    </div>

    <!-- Subtitle -->
    <ul
      v-if="subtitleArr"
      data-slot="subtitle"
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

    <Component
      :is="notification.componentBelow.component"
      v-if="notification.componentBelow"
      :notification
      v-bind="notification.componentBelow?.props"
    />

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
