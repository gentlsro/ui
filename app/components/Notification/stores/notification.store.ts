import { announce } from '@ui-sdk/core'
import { defineStore } from 'pinia'

// Types
import type { INotification } from '../types/notification.type'

export const useNotificationStore = defineStore('notification', () => {
  const notifications = ref<INotification[]>([])
  const notificationsHistory = ref<INotification[]>([])
  const hostIds = ref<symbol[]>([])

  const activeHostId = computed(() => hostIds.value.at(-1))

  function registerHost(id: symbol) {
    if (!hostIds.value.includes(id)) {
      hostIds.value = [...hostIds.value, id]
    }
  }

  function unregisterHost(id: symbol) {
    hostIds.value = hostIds.value.filter(hostId => hostId !== id)
  }

  const notificationIdxById = computed(() => {
    return notifications.value.reduce((agg, notification, idx) => {
      agg[notification.id] = idx

      return agg
    }, {} as Record<string | number, number>)
  })

  /** Equal notifications share a key: callers often build a new subtitle array on each call */
  function getNotificationKey(notification: Omit<INotification, 'id'>) {
    const subtitle = notification.subtitle ?? []
    const lines = (Array.isArray(subtitle) ? subtitle : [subtitle]).filter(Boolean)

    return JSON.stringify([notification.type, notification.title, lines])
  }

  function addNotification(notification: Omit<INotification, 'id'>) {
    const key = getNotificationKey(notification)
    const sameNotification = notifications.value.find(notif => {
      return getNotificationKey(notif) === key
    })

    if (sameNotification?.counter !== undefined) {
      sameNotification.counter++
    } else {
      notifications.value = [
        { ...notification, counter: 1, id: generateUUID() },
        ...notifications.value,
      ]
    }

    // The notifications are not a live region: screen readers hear each one through ui-sdk's announcer, which
    // stays readable while a modal dialog makes the rest of the page inert
    if (import.meta.client) {
      const subtitle = [notification.subtitle ?? []].flat().filter(Boolean)

      announce([notification.title, ...subtitle].join('. '), {
        priority: notification.type === 'negative' || notification.type === 'warning' ? 'assertive' : 'polite',
      })
    }

    notificationsHistory.value = [
      { ...notification, id: generateUUID(), timeout: 0 },
      ...notificationsHistory.value,
    ].slice(0, 50)
  }

  function removeNotification(id: INotification['id']) {
    notifications.value = notifications.value.filter(notif => notif.id !== id)
  }

  function removeAllNotifications() {
    notifications.value = []
  }

  return {
    notifications,
    notificationsHistory,
    notificationIdxById,
    activeHostId,
    registerHost,
    unregisterHost,
    addNotification,
    removeNotification,
    removeAllNotifications,
  }
})
