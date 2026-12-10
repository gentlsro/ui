export const DRAWER_DEFAULT_PROPS = {
  ui: {
    containerClass() {
      const base = 'flex flex-col gap-1 top-0 bg-elevated border-line-soft shadow-popover z-(--zDrawer) max-w-full [&.drawer--right]:border-l [&.drawer--left]:border-r'

      // Side positioning (overlay modes only ~ in the `relative` mode the drawer sits in the document flow)
      const right = '[&.drawer--right:not(.is-relative)]:right-0 [&.drawer--right:not(.is-relative)]:translate-x-full'
      const left = '[&.drawer--left:not(.is-relative)]:left-0 [&.drawer--left:not(.is-relative)]:-translate-x-full'

      // State
      const open = '[&.is-open]:!translate-x-0 [&.is-open]:opacity-100'
      const closed = 'opacity-0'

      // Positioning modes
      const fixed = '[&:not(.is-absolute):not(.is-relative)]:fixed [&:not(.is-absolute):not(.is-relative)]:top-(--visual-viewport-offset-top,0px) [&:not(.is-absolute):not(.is-relative)]:h-(--visual-viewport-height,100dvh)'
      const absolute = '[&.is-absolute]:absolute [&.is-absolute]:bottom-0'
      const relative = '[&.is-relative]:relative [&.is-relative]:shrink-0 [&.is-relative:not(.is-open)]:overflow-x-hidden'
      const notFullHeightFixed = '[&:not(.is-full-height):not(.is-absolute):not(.is-relative)]:mt-(--navHeight)'

      return {
        base,
        right,
        left,
        open,
        closed,
        fixed,
        absolute,
        relative,
        notFullHeightFixed,
        all: `${base} ${right} ${left} ${open} ${closed} ${fixed} ${absolute} ${relative} ${notFullHeightFixed}`,
      } as const
    },

    titleClass() {
      const base = 'flex gap-2 items-center px-3 py-2 border-b border-line-soft bg-elevated font-semibold text-ink'

      return {
        base,
        all: base,
      } as const
    },
  },
}
