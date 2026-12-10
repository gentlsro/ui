import { isElementInViewport } from './is-element-in-viewport'
import { shouldAutofocus } from './should-autofocus'

export function focusFirstInput(payload: {
  el?: HTMLElement
  lastPointerDownType?: PointerEvent['pointerType']
}) {
  const { el, lastPointerDownType } = payload

  // Suppress autofocus on phones so the virtual keyboard does not obscure the form;
  // desktops and larger touch devices (>= sm) keep autofocus enabled.
  const shouldFocus = shouldAutofocus(lastPointerDownType)

  if (shouldFocus) {
    const inputElements = el?.querySelectorAll('.wrapper__body') || []

    const firstEditableField = Array.from(inputElements).find(el => {
      const inputChild = el.querySelector('[data-slot="control"]:not([readonly]):not([disabled])') as HTMLElement

      return !!inputChild
    }) as HTMLElement

    const firstEditableInput = firstEditableField?.querySelector('[data-slot="control"]:not([readonly]):not([disabled])') as HTMLElement

    if (firstEditableInput) {
      const isInViewPort = isElementInViewport(firstEditableInput)

      if (isInViewPort) {
        firstEditableInput.focus()
      }
    }
  }
}
