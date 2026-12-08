// Types
import type { ICrudBtnProps } from '../types/crud-btn-props.type'

/**
 * Names an icon-only CRUD button (`noLabel`) by its action, unless the
 * configured button props already name it. A label shown on the button names
 * it through Btn, so it needs no extra attribute.
 */
export function getCrudBtnNameAttrs(
  props: Pick<ICrudBtnProps, 'btnProps' | 'noLabel'>,
  actionName: string,
): { 'aria-label'?: string } {
  const { label, tooltip } = props.btnProps ?? {}

  if (!props.noLabel || label || tooltip?.label) {
    return {}
  }

  return { 'aria-label': actionName }
}
