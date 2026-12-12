/**
 * The element a popup's `#trigger` slot rendered. The slot binds `attrs` to its
 * element (`v-bind="props"`); the popup finds that element again after mount.
 *
 * Each kind marks its trigger with its own attribute, so one element can be the
 * trigger of a menu and a tooltip at once
 * (`v-bind="{ ...menu.props, ...tooltip.props }"`), and the consumer's own `id`
 * stays untouched. The attribute is in the server HTML too.
 */
export function usePopupTrigger(kind: 'dialog' | 'menu' | 'tooltip') {
  const id = useId()
  const attribute = `data-${kind}-trigger`

  return {
    attrs: { [attribute]: id },
    getEl: () => document.querySelector<HTMLElement>(`[${attribute}="${CSS.escape(id)}"]`),
  }
}
