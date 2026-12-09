import type { ExtendedDataType } from '$dataType'

// Types
import type { IInputProps } from '../../types/input-props.type'

export type IChipInputProps = Omit<IInputProps, 'modelValue'> & {
  /**
   * The values, one chip each
   */
  modelValue?: Array<string | number>

  /**
   * Number types parse each value by the locale and never split on a comma
   * (it can be the decimal or the thousand separator)
   */
  dataType?: ExtendedDataType
}
