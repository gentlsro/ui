// Types
import type { IListProps } from '../../types/list-props.type'

/**
 * The selected values (items or keys) of a List model: none when the model is nil or equals the `emptyValue`
 * sentinel (which may be any value, `0` or an array included), else the model as an array
 */
export function getListSelectedValues(
  selection: IListProps['selection'],
  emptyValue?: unknown,
): unknown[] {
  if (isNil(selection) || (emptyValue !== undefined && isEqual(selection, emptyValue))) {
    return []
  }

  return Array.isArray(selection) ? selection : [selection]
}
