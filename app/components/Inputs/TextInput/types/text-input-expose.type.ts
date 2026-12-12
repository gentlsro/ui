import type { IInputExpose } from '../../types/input-contract.type'

export type ITextInputExpose = IInputExpose & {
  sync: (value: string | number | null | undefined) => void
}
