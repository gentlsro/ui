// Types
import type { IBtnProps } from '../types/btn-props.type'

// Theme
import type { BtnSize } from '../btn.theme'
import { btnTheme } from '../btn.theme'

type ButtonStyleProps = Pick<IBtnProps, 'size' | 'align' | 'noUppercase' | 'noBold' | 'noDim' | 'round' | 'rounded'
  | 'outlined' | 'stacked' | 'disabled' | 'disableStyle' | 'loading' | 'noPressEffect'> & { hasLabel: boolean }

/** Whether a press pushes the button in: not while it is disabled or loading, nor when turned off */
function isPressable(props: Pick<IBtnProps, 'disabled' | 'loading' | 'noPressEffect'>) {
  return !props.disabled && !props.loading && !props.noPressEffect
}

export function resolveBtnTheme(props: Omit<ButtonStyleProps, 'hasLabel'>, hasLabel: boolean, hasIcon = false) {
  return btnTheme({
    size: props.size ?? 'md',
    align: props.align,
    hasLabel,
    hasIcon,
    interactive: !props.disabled,
    uppercase: props.noUppercase === false,
    bold: !props.noBold,
    dimmed: !props.noDim,
    round: !!props.round,
    rounded: !!props.rounded,
    outlined: !!props.outlined,
    stacked: !!props.stacked,
    disabled: !!props.disabled,
    disableStyle: props.disableStyle ?? 'filled',
    pressable: isPressable(props),
  })
}

// Most callbacks only read defaults.all. Build a private size map only if requested.
export function btnPartDefaults(slot: keyof typeof btnTheme.slots, all: string) {
  let sizes: Record<BtnSize, string> | undefined

  return {
    all,
    base: btnTheme.slots[slot],
    get sizes() {
      sizes ??= Object.fromEntries(
        (Object.keys(btnTheme.variants.size) as BtnSize[]).map(name => {
          const parts: Partial<Record<typeof slot, string>> = btnTheme.variants.size[name]

          return [name, parts[slot] ?? '']
        }),
      ) as Record<BtnSize, string>

      return sizes
    },
  } as const
}

function part(slot: keyof typeof btnTheme.slots, size: BtnSize, variants: Parameters<typeof btnTheme>[0] = {}) {
  return btnPartDefaults(slot, btnTheme({ size, ...variants })[slot]())
}

/** Compatibility for consumers that resolve individual defaults outside Btn. */
export const BTN_DEFAULT_PROPS = {
  ui: {
    containerClass(props: ButtonStyleProps) {
      return btnPartDefaults('base', resolveBtnTheme(props, props.hasLabel).base())
    },

    iconClass(payload: { size: BtnSize }) {
      return part('icon', payload.size)
    },

    labelClass(payload: Pick<ButtonStyleProps, 'size' | 'align'>) {
      return part('label', payload.size ?? 'md', { align: payload.align })
    },

    focusHelperClass(payload: Pick<IBtnProps, 'disabled' | 'loading' | 'noPressEffect'> = {}) {
      return part('focusHelper', 'auto', { pressable: isPressable(payload) })
    },

    loadingClass() {
      return part('loading', 'auto')
    },

    loaderClass(payload: { size: BtnSize }) {
      return part('loader', payload.size)
    },
  },
}

/**
 * Sizes `labelBreakpoint` takes: the container sizes (`@2xl:` …), so a button drops its label where the container's
 * other `@…:` classes switch
 */
export const BTN_LABEL_BREAKPOINTS = ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', '7xl'] as const
