import { isRTL } from '@ui-sdk/core'

export type IRovingOrientation = 'horizontal' | 'vertical' | 'both'

/**
 * The item an arrow key, Home or End moves a roving tab stop to (tabs, a
 * radio group, a segmented control), wrapping around at the ends. Left and
 * right flip in right-to-left text. `undefined` for any other key.
 *
 * `items` are the enabled ones, in order; `current` is the index of the item
 * the key was pressed on (-1 when none is).
 */
export function rovingTarget<T>(
  items: readonly T[],
  current: number,
  event: KeyboardEvent,
  options?: { orientation?: IRovingOrientation, el?: Element | null },
): T | undefined {
  const orientation = options?.orientation ?? 'both'
  const forward = isRTL(options?.el ?? (event.target as Element | null)) ? 'ArrowLeft' : 'ArrowRight'
  const backward = forward === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight'

  const steps: Record<string, number | undefined> = {
    Home: -Infinity,
    End: Infinity,
    ...(orientation !== 'vertical' && { [forward]: 1, [backward]: -1 }),
    ...(orientation !== 'horizontal' && { ArrowDown: 1, ArrowUp: -1 }),
  }

  const step = steps[event.key]

  if (step === undefined || !items.length || event.altKey || event.ctrlKey || event.metaKey) {
    return
  }

  if (!Number.isFinite(step)) {
    return step > 0 ? items.at(-1) : items[0]
  }

  if (current < 0) {
    return step > 0 ? items[0] : items.at(-1)
  }

  return items[(current + step + items.length) % items.length]
}
