export const DRAWER_DEFAULT_PROPS = {
  ui: {
    containerClass() {
      const base = 'flex flex-col gap-1 top-0 bg-white/85 dark:bg-[#080808]/95 z-(--zDrawer) max-w-full'

      // Side positioning (overlay modes only ~ in the `relative` mode the drawer sits in the document flow)
      const right = '[&.drawer--right:not(.is-relative)]:right-0 [&.drawer--right:not(.is-relative)]:translate-x-full'
      const left = '[&.drawer--left:not(.is-relative)]:left-0 [&.drawer--left:not(.is-relative)]:-translate-x-full'

      // State
      const open = '[&.is-open]:!translate-x-0 [&.is-open]:opacity-100'
      const closed = 'opacity-0'

      // Positioning modes
      const fixed = '[&:not(.is-absolute):not(.is-relative)]:fixed [&:not(.is-absolute):not(.is-relative)]:h-full'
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
      const base = 'flex gap-2 items-center p-1 m-1 rounded-custom bg-slate-100 dark:bg-[#080808]'

      return {
        base,
        all: base,
      } as const
    },
  },
}
