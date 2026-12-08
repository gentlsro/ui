import { bindDrag } from '@ui-sdk/core'

type IUseDrawerResizeOptions = {
  /**
   * The width of the drawer ~ written to while dragging the resizer
   */
  width: Ref<number>

  /**
   * The side of the page the drawer sits on ~
   * the resizer sits on the inner edge (the opposite one)
   */
  side: MaybeRefOrGetter<'left' | 'right'>

  /**
   * How narrow the drawer can get
   *
   * @default 200
   */
  minWidth?: number

  /**
   * How wide the drawer can get
   *
   * @default Infinity
   */
  maxWidth?: number
}

/**
 * Resizes a drawer by dragging the resizer on its inner edge
 */
export function useDrawerResize(options: IUseDrawerResizeOptions) {
  const isResizing = ref(false)

  const minWidth = options.minWidth ?? 200
  const maxWidth = options.maxWidth ?? Number.POSITIVE_INFINITY

  let stopDrag: (() => void) | undefined

  function clearResize() {
    stopDrag = undefined
    document.documentElement.classList.remove('select-none')
    document.body.classList.remove('cursor-col-resize')
    isResizing.value = false
  }

  /**
   * Follows the pointer that pressed the resizer (`@ui-sdk/core`'s `bindDrag`:
   * pointer capture, one move per frame); Escape puts the width back
   */
  function handlePointerDown(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || !(event.currentTarget instanceof HTMLElement)) {
      return
    }

    event.preventDefault()

    const startX = event.clientX
    const startWidth = options.width.value
    isResizing.value = true

    getSelection()?.removeAllRanges()
    document.documentElement.classList.add('select-none')
    document.body.classList.add('cursor-col-resize')

    stopDrag?.()
    stopDrag = bindDrag(event.currentTarget, event, {
      cancelOnEscape: true,
      onMove: ({ x }) => {
        // Dragging the resizer away from the drawer (towards the page) grows it
        const diffX = (x - startX) * (toValue(options.side) === 'left' ? 1 : -1)

        options.width.value = Math.min(Math.max(startWidth + diffX, minWidth), maxWidth)
      },
      onEnd: (_event, canceled) => {
        if (canceled) {
          options.width.value = startWidth
        }

        clearResize()
      },
    })
  }

  // (only a resize in progress has classes to clear; on the server there is no document)
  onScopeDispose(() => {
    if (!stopDrag) {
      return
    }

    stopDrag()
    clearResize()
  })

  return {
    handlePointerDown,
    isResizing,
  }
}
