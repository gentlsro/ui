import { vi } from 'vitest'
import { nextTick } from 'vue'

/** The parts of a real press an overlay listens to, with the focus move the browser makes in between */
export async function press(el: HTMLElement) {
  const init = { bubbles: true, cancelable: true, composed: true, button: 0, detail: 1 }
  const focusable = el.closest<HTMLElement>('input, button, [tabindex]')

  el.dispatchEvent(new PointerEvent('pointerdown', { ...init, pointerType: 'mouse' }))

  if (el.dispatchEvent(new MouseEvent('mousedown', init))) {
    if (focusable) {
      focusable.focus()
    } else if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
  }

  el.dispatchEvent(new PointerEvent('pointerup', { ...init, pointerType: 'mouse' }))
  el.dispatchEvent(new MouseEvent('mouseup', init))
  el.dispatchEvent(new MouseEvent('click', init))
  await settle()
}

export async function pressKey(key: string, init: KeyboardEventInit = {}) {
  const target = document.activeElement ?? document.body
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, composed: true, ...init })

  target.dispatchEvent(event)
  await settle()

  return event
}

/** Every flush, timeout and animation frame that is due */
export async function settle() {
  for (let i = 0; i < 4; i++) {
    await nextTick()
    await new Promise(resolve => setTimeout(resolve, 5))
  }
}

/** Another control on the page, to press or to move the focus to */
export function addOutsideButton() {
  const button = document.createElement('button')

  button.textContent = 'outside'
  document.body.append(button)

  return button
}

/**
 * A component whose code arrives when the test says so: `load()` delivers it. Its async wrapper keeps what it loaded,
 * so import the component under test after this, in each test
 */
export function holdChunk(path: string, load: () => Promise<unknown>) {
  const gate = Promise.withResolvers<void>()

  vi.resetModules()
  vi.doMock(path, async importOriginal => {
    await gate.promise

    return importOriginal()
  })

  return async () => {
    gate.resolve()
    await load()
    await settle()
  }
}
