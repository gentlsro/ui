// Types
import type { IFloatingUIProps } from '../../../types/floating-ui-props.type'

// Constants
import type { BREAKPOINTS } from '../../../constants/breakpoints'

export type IMenuProxyProps = IFloatingUIProps & {
  breakpoint?: keyof typeof BREAKPOINTS
}

export type IMenuProxyExpose = {
  isOpen: Readonly<Ref<boolean>>
  show: () => void
  hide: (force?: boolean) => void
  toggle: () => void
  recomputePosition: () => void
  getFloatingEl: () => HTMLElement | undefined
}
