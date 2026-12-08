// @unocss-include

/**
 * The append row's classes in the old callback shape (`appendClass: ({ defaults }) => defaults.all`), kept for
 * Selector until it moves to `inputWrapperTheme` (`inputAddonClass`). Nothing else should use it
 *
 * @deprecated Use `inputAddonClass` from `input-wrapper.theme`
 */
export const INPUT_WRAPPER_DEFAULT_PROPS = {
  ui: {
    appendClass() {
      const base = 'flex shrink-0 items-center justify-center gap-1 px-2'

      return {
        base,
        all: base,
      } as const
    },
  },
}
