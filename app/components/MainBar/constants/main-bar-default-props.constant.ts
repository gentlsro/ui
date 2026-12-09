export const MAIN_BAR_DEFAULT_PROPS = {
  ui: {
    containerClass() {
      const base = 'flex relative flex-col gap-x-2 pt-2 z-(--zMainBar) w-full shrink-0 bg-white dark:bg-darker pb-2'

      return {
        base,
        all: base,
      } as const
    },

    contentClass() {
      const base = 'flex gap-x-4 grow items-center rounded-custom'

      return {
        base,
        all: base,
      } as const
    },

    titleWrapperClass() {
      const base = 'flex flex-col grow overflow-auto relative rounded-custom'

      return {
        base,
        all: base,
      } as const
    },

    titleClass() {
      const base = ''

      return {
        base,
        all: base,
      } as const
    },

    subtitleClass() {
      const base = 'text-sm tracking-wide text-ca px-4 pb-2 -mt-1'

      return {
        base,
        all: base,
      } as const
    },

    actionsClass() {
      const base = 'flex flex-col self-start mt-1 mx-2'

      return {
        base,
        all: base,
      } as const
    },
  },
}

