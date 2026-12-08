import { blurFocusedInput } from '#layers/utilities/app/utils/blur-focused-input'

type Hideable = Element & {
  hide?: () => void
}

export default defineNuxtPlugin(() => {
  // Escape first dismisses the visible notifications. It runs in the capture
  // phase, before the layer stack (`useLayer`) sees the key, and marks the key
  // handled, so the same press doesn't also close the topmost menu or dialog.
  useEventListener(document, 'keydown', (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !document.querySelector('[data-slot="notification"]')) {
      return
    }

    event.preventDefault()
    const notificationsElement = document.querySelector('[data-slot="notifications"]') as Hideable | null
    notificationsElement?.hide?.()
  }, { capture: true })

  // After the focused input handled its own Escape (an emit-on-blur input
  // discards its draft first), blur it
  onKeyStroke('Escape', () => blurFocusedInput())
})
