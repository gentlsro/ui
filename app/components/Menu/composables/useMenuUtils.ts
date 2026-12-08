// Types
import type { IMenuProps } from '../types/menu-props.type'

export function useMenuUtils() {
  function getMenuProps(props: IMenuProps) {
    return reactivePick(props, [
      'beforeHideFnc',
      'boundary',
      'cover',
      'dense',
      'fallbackPlacements',
      'fit',
      'ignoreClickOutside',
      'manual',
      'matchHeight',
      'matchWidth',
      'maxHeight',
      'modelValue',
      'noArrow',
      'noBounce',
      'noClose',
      'noMove',
      'noOverlay',
      'noTransition',
      'noUplift',
      'offset',
      'persistent',
      'placement',
      'title',
      'transitionClass',
      'transitionDuration',
      'trigger',
      'target',
      'referenceTarget',
      'virtualConfig',
      'virtualDimensions',
    ])
  }

  return { getMenuProps }
}
