// Types
import type { IDialogProps } from '../types/dialog-props.type'

// Browsers expose no API for the Tab order and `tabIndex` misreports it (0 for a link without `href`,
// -1 for a `contenteditable`), so the elements Tab stops at are listed
const TABBABLE_SELECTOR = 'a[href], button, input, select, textarea, [tabindex], [contenteditable]:not([contenteditable="false"])'
const NOT_TABBABLE_SELECTOR = '[tabindex^="-"], :disabled, [inert], [inert] *'

function getTabbableEls(el: HTMLElement) {
  return Array.from(el.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR))
    .filter(el => !el.matches(NOT_TABBABLE_SELECTOR) && el.getClientRects().length > 0)
}

export function useDialogFocus(payload: {
  model: Ref<boolean>
  props: IDialogProps
  floatingEl: Ref<HTMLElement | undefined>
  contentEl: Ref<HTMLElement | undefined>
  dialogWrapperEl: Ref<HTMLElement | undefined>
}) {
  const { model, props, floatingEl, contentEl, dialogWrapperEl } = payload

  // Utils
  const uiStore = useUIStore()
  const { getLastFloatingUI } = useFloatingUIUtils()

  let openerEl: HTMLElement | null = null

  // Without its overlay the page beside the dialog stays usable, the focus included
  function isTrappingFocus() {
    return model.value && !props.noOverlay && !props.noFocusTrap
  }

  function focusFirstField(dialogEl: HTMLElement) {
    if (!isTrappingFocus() || dialogEl.contains(document.activeElement)) {
      return
    }

    // A field focused after a touch would bring up the virtual keyboard over the dialog
    const fieldEl = uiStore.lastPointerDownType === 'touch'
      ? null
      : contentEl.value?.querySelector<HTMLElement>('.control:not([readonly]):not([disabled])')

    uiStore.focusQuietly(fieldEl ?? dialogEl)
  }

  function keepTabInside(ev: KeyboardEvent) {
    const dialogEl = floatingEl.value

    // A menu opened from the dialog is the layer above it and keeps the Tab key to itself
    if (ev.key !== 'Tab' || !dialogEl || !isTrappingFocus() || getLastFloatingUI() !== dialogWrapperEl.value) {
      return
    }

    const tabbableEls = getTabbableEls(dialogEl)
    const firstEl = tabbableEls[0] ?? dialogEl
    const lastEl = tabbableEls.at(-1) ?? dialogEl
    const activeEl = document.activeElement
    const isLeaving = activeEl === (ev.shiftKey ? firstEl : lastEl)
      || activeEl === dialogEl
      || !dialogEl.contains(activeEl)

    if (isLeaving) {
      const targetEl = ev.shiftKey ? lastEl : firstEl

      ev.preventDefault()
      targetEl.focus()
    }
  }

  useEventListener(document, 'keydown', keepTabInside)

  whenever(floatingEl, focusFirstField, { flush: 'post' })

  watch(model, isOpen => {
    if (isOpen) {
      openerEl = isTrappingFocus() ? document.activeElement as HTMLElement | null : null

      return
    }

    const activeEl = document.activeElement
    const hasUserMovedFocus = activeEl !== document.body && !floatingEl.value?.contains(activeEl)

    if (openerEl?.isConnected && !hasUserMovedFocus) {
      uiStore.focusQuietly(openerEl)
    }

    openerEl = null
  }, { immediate: true })
}
