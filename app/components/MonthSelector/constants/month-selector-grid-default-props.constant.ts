export const MONTH_SELECTOR_GRID_DEFAULT_PROPS = {
  ui: {
    containerClass() {
      const base = 'grid grid-cols-2 xm:grid-cols-3 gap-1'

      return {
        base,
        all: base,
      } as const
    },

    monthBtnClass() {
      const base = 'capitalize transition-none'

      // States (via CSS selectors)
      const selected = '[&.is-selected]:bg-primary [&.is-selected]:text-on-primary'
      const current = '[&.is-current]:inset-ring-2 [&.is-current]:inset-ring-subtle'

      return {
        base,
        selected,
        current,
        all: `${base} ${selected} ${current}`,
      } as const
    },
  },
}
