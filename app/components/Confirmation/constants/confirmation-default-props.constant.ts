export const CONFIRMATION_DEFAULT_PROPS = {
  ui: {
    containerClass() {
      const base = 'flex flex-col inset-0 absolute bg-white dark:bg-[#080808] rounded-custom z-(--zMax)'

      return {
        base,
        all: base,
      } as const
    },

    checkmarkClass() {
      const base = 'flex flex-col items-center justify-center grow'

      return {
        base,
        all: base,
      } as const
    },

    textClass() {
      const base = 'text-[0.875rem] text-center px-4'

      return {
        base,
        all: base,
      } as const
    },

    actionsClass() {
      const base = 'flex items-center px-3 py-1 shrink-0 justify-end gap-x-3'

      return {
        base,
        all: base,
      } as const
    },
  },
}
