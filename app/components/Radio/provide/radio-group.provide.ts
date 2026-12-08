import type { ComputedRef, InjectionKey } from 'vue'

// Types
import type { IRadioProps } from '../types/radio-props.type'

/** What a RadioGroup shares with its Radios */
export type IRadioGroupContext = {
  /** The group's value: a Radio whose `val` matches it is checked */
  model: ComputedRef<any>
  name: ComputedRef<string>
  disabled: ComputedRef<boolean>
  size: ComputedRef<IRadioProps['size']>
  color: ComputedRef<IRadioProps['color']>
  comparatorFn: ComputedRef<IRadioProps['comparatorFn']>
  /** The `val` of the radio that takes Tab focus: the checked one, else the first enabled one */
  tabStop: ComputedRef<any>
  select: (val: any) => void
  register: (radio: { val: () => any, disabled: () => boolean }) => () => void
}

export const radioGroupKey: InjectionKey<IRadioGroupContext> = Symbol('__radioGroup')
