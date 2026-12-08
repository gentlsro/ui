// @vapor-ready: module state and plain functions, no implicit component instance

/**
 * The open modal dialogs, in the order they opened. A native modal `<dialog>`
 * makes the rest of the page inert, so overlays must render inside the
 * topmost one to stay usable.
 */
const openModals = shallowRef<HTMLDialogElement[]>([])

/**
 * Registers an open modal dialog; the returned function unregisters it
 */
export function registerModal(dialog: HTMLDialogElement) {
  openModals.value = [...openModals.value, dialog]

  return () => {
    openModals.value = openModals.value.filter(openDialog => openDialog !== dialog)
  }
}

/**
 * Where an overlay opened from `anchor` renders: inside the dialog the anchor
 * sits in, else inside the topmost open modal, else in the body. Read it when
 * the overlay opens; the server always renders into the body.
 */
export function resolveLayerHost(anchor?: unknown): HTMLElement | 'body' {
  if (!import.meta.client) {
    return 'body'
  }

  const anchorDialog = anchor instanceof Element ? anchor.closest('dialog') : null

  if (anchorDialog?.open) {
    return anchorDialog
  }

  return openModals.value.at(-1) ?? 'body'
}

/**
 * The topmost open modal dialog, for overlays that stay mounted (notifications,
 * the shared tooltip) and move into each modal while it is open
 */
export function useTopModal() {
  return computed(() => openModals.value.at(-1))
}

/**
 * The element to append a temporary node to (a drag ghost, a focus holder) so
 * it stays visible and usable while a modal dialog is open
 */
export function getLayerHostEl(anchor?: unknown): HTMLElement {
  const host = resolveLayerHost(anchor)

  return host === 'body' ? document.body : host
}

/**
 * The dialogs on the page that overlays may render in, until each starts to
 * leave. An overlay still open in one when it leaves moves out to the body.
 */
const hostDialogs = shallowRef<ReadonlySet<HTMLDialogElement>>(new Set())

/**
 * Registers a dialog overlays may render in; the returned function
 * unregisters it
 */
export function registerHostDialog(dialog: HTMLDialogElement) {
  hostDialogs.value = new Set([...hostDialogs.value, dialog])

  return () => {
    hostDialogs.value = new Set([...hostDialogs.value].filter(hostDialog => hostDialog !== dialog))
  }
}

/**
 * Keeps an overlay's mount point valid: when the dialog it renders in leaves
 * the page, it moves to the body instead of leaving with it
 */
export function useLayerHostFallback(host: Ref<HTMLElement | 'body'>) {
  if (!import.meta.client) {
    return
  }

  watch(
    () => {
      const current = host.value

      return current instanceof HTMLDialogElement && !hostDialogs.value.has(current)
    },
    isGone => {
      if (isGone) {
        host.value = 'body'
      }
    },
    { flush: 'sync' },
  )
}
