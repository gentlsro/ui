import type { ComponentInternalInstance } from 'vue'

/**
 * Closes the current dialog/menu
 *
 * If we provide a DOM `target`, it will close its nearest dialog/menu.
 * Otherwise it will close the latest dialog/menu. The open overlays come
 * from the layer stack (`useLayer`), oldest first.
 */
export function $hide(options?: {
  /**
   * A floating element or any DOM descendant within it.
   * An explicitly missing target does nothing instead of closing another overlay.
   */
  target?: Element | null

  /** Legacy VDOM owner. An explicit DOM target takes precedence. */
  instance?: ComponentInternalInstance | null

  /**
   * When true, all the floating UIs will be hidden (with exception of `ignore`d elements)
   *
   * NOTE: When `all` is true, the `target` does nothing
   */
  all?: boolean

  /**
   * Elements to skip when hiding all overlays or the latest overlay
   */
  ignore?: Element[]

  /**
   * With `all`, only matching elements after this boundary in DOM order are hidden
   *
   * NOTE: Takes precedence over `ignore`
   */
  ignoreUntilEl?: Element | null

  /**
   * The type of the floating element to hide
   */
  type?: 'menu' | 'dialog'

  /**
   * When true, the floating element will be hidden even when having `persistent` prop
   */
  force?: boolean
}) {
  if (typeof document === 'undefined') {
    return
  }

  const { target, all, ignoreUntilEl, type, force = false } = options ?? {}
  let { ignore = [] } = options ?? {}

  const layers = getHideableLayers().filter(layer => !type || layer.type === type)

  if (all) {
    if (ignoreUntilEl) {
      const idx = layers.findIndex(layer => layer.el === ignoreUntilEl)

      ignore = layers.slice(0, idx + 1).map(layer => layer.el)
    }

    layers
      .filter(layer => !ignore.includes(layer.el))
      .forEach(layer => layer.hide(force))

    return
  }

  if (options && ('target' in options || 'instance' in options)) {
    // eslint-disable-next-line vapor/renderer-independent -- legacy `instance` option for VDOM callers; Vapor callers pass `target`
    const root = 'target' in options ? target : options.instance?.vnode.el
    const element = root instanceof Element ? root : root?.parentElement

    // The innermost overlay around it, which opened last of those around it
    const layer = element && layers.findLast(layer => layer.el.contains(element))

    layer?.hide(force)

    return
  }

  // Ignoring the latest overlay does not fall through to an older one.
  const latest = layers.at(-1)

  if (latest && !ignore.includes(latest.el)) {
    latest.hide(force)
  }
}
