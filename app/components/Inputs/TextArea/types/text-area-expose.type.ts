import type { FactoryOpts, InputMask } from 'imask'

import type { IInputExpose } from '../../types/input-contract.type'

export type ITextAreaExpose = IInputExpose & {
  updateMask: (callback: (mask: InputMask<FactoryOpts>) => void) => void
}
