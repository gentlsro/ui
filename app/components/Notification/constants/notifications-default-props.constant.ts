// @unocss-include

export const NOTIFICATIONS_DEFAULT_PROPS = {
  ui: {
    containerClass() {
      const base = 'flex flex-col gap-y-1 transition-transform fixed z-$zMax w-80 md:w-100 max-w-[calc(100vw-2.5rem)] flex-center'

      return {
        base,
        all: base,
      } as const
    },
  },
}
