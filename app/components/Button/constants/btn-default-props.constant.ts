// Types
import type { IBtnProps } from '../types/btn-props.type'

// Theme
import type { BtnSize } from '../btn.theme'
import { btnTheme } from '../btn.theme'

type ButtonStyleProps = Pick<IBtnProps, 'size' | 'align' | 'noUppercase' | 'noBold' | 'noDim' | 'round' | 'rounded'
  | 'outlined' | 'stacked' | 'disabled' | 'disableStyle'> & { hasLabel: boolean }

/** A part's own classes (`base`), its classes per size (`sizes`) and what `btnTheme` resolves for the props (`all`) */
function part(slot: keyof typeof btnTheme.slots, size: BtnSize, variants: Parameters<typeof btnTheme>[0] = {}) {
  const sizes = Object.fromEntries(
    (Object.keys(btnTheme.variants.size) as BtnSize[]).map(name => [name, (btnTheme.variants.size[name] as Partial<Record<typeof slot, string>>)[slot] ?? '']),
  ) as Record<BtnSize, string>

  return {
    base: btnTheme.slots[slot],
    sizes,
    all: btnTheme({ size, ...variants })[slot](),
  } as const
}

/**
 * The `defaults` each `ui` callback of Btn gets: `ui.containerClass: ({ defaults }) => `${defaults.all} w-8``
 */
export const BTN_DEFAULT_PROPS = {
  ui: {
    containerClass(props: ButtonStyleProps) {
      return part('base', props.size ?? 'md', {
        align: props.align,
        hasLabel: props.hasLabel,
        interactive: !props.disabled,
        uppercase: !props.noUppercase,
        bold: !props.noBold,
        dimmed: !props.noDim,
        round: !!props.round,
        rounded: !!props.rounded,
        outlined: !!props.outlined,
        stacked: !!props.stacked,
        disabled: !!props.disabled,
        disableStyle: props.disableStyle ?? 'filled',
      })
    },

    iconClass(payload: { size: BtnSize }) {
      return part('icon', payload.size)
    },

    labelClass(payload: Pick<ButtonStyleProps, 'size' | 'align'>) {
      return part('label', payload.size ?? 'md', { align: payload.align })
    },

    focusHelperClass() {
      return part('focusHelper', 'auto')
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
