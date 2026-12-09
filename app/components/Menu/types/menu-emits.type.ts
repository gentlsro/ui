import type { IMenuProps } from './menu-props.type'
import type { PopupPlacement } from '../../../composables/usePopupPosition'

export type IMenuEmits = {
  (e: 'update:virtualDimensions', value: IMenuProps['virtualDimensions']): void
  (e: 'update:modelValue', val: boolean): void
  (e: 'hide'): void
  (e: 'show'): void
  (e: 'update:placement', placement: PopupPlacement): void
  (e: 'beforeHide'): void
  (e: 'beforeShow'): void
}
