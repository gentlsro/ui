<script setup lang="ts" vapor>
// Types
import type { INotificationsProps } from './types/notifications-props.type'

// Theme
import { notificationsTheme } from './notification.theme'

// Store
import { useNotificationStore } from './stores/notification.store'

// Layers
import { bindPersistentLayer } from '@ui-sdk/core'

// (the root is a Teleport, so the attributes go on the host element)
defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<INotificationsProps>(), {
  ...getComponentProps('notifications'),
})

// Utils
const mergedProps = computed(() => getComponentMergedProps('notifications', props))

// Store
const notificationStore = useNotificationStore()
const { notifications, activeHostId } = storeToRefs(notificationStore)

// When a page mounts its own `<Notifications>` on top of the module's auto-mounted host,
// only the most recently mounted host renders rows so toasts are never duplicated.
const hostId = Symbol('notifications-host')
if (import.meta.client) {
  notificationStore.registerHost(hostId)
  onScopeDispose(() => notificationStore.unregisterHost(hostId))
}

const activeNotifications = computed(() => {
  return activeHostId.value === hostId ? notifications.value : []
})

// Layout
const notificationsEl = useTemplateRef<HTMLDivElement>('notificationsEl')
watch(notificationsEl, (element, _prevEl, onCleanup) => {
  if (!element) {
    return
  }

  Object.assign(element, { hide: notificationStore.removeAllNotifications })

  // A press on a notification is not a press outside the open menus and dialogs
  onCleanup(bindPersistentLayer(element))
}, { flush: 'post' })

// While a modal dialog is open the rest of the page is inert, so the
// notifications move into the topmost one and back out when it closes
const topModal = useTopModal()

// Styles
const ui = computed(() => {
  return { base: notificationsTheme({ placement: props.placement }).base({ class: mergedProps.value?.ui?.base }) }
})
</script>

<template>
  <Teleport
    :to="topModal ?? 'body'"
    :disabled="!topModal"
  >
    <div
      ref="notificationsEl"
      data-slot="notifications"
      :class="ui.base"
      v-bind="$attrs"
    >
      <TransitionGroup name="list">
        <NotificationRow
          v-for="notification in activeNotifications"
          :key="notification.id"
          :notification
          @hide="notificationStore.removeNotification(notification.id)"
        />
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style lang="scss">
.list-move, /* apply transition to moving elements */
.list-enter-active,
.list-leave-active {
  transition: all 0.5s ease;
}

.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: translateY(-100%);
}
</style>
