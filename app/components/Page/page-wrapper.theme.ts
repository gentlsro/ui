import { tv } from '../../theme/tv'

/** The PageWrapper look; the `ui` prop merges over these slots */
export const pageWrapperTheme = tv({
  slots: {
    base: 'relative z-(--zPageWrapper) grow ease-out',
    content: 'flex grow flex-col overflow-x-hidden overflow-y-auto',
    loading: 'flex size-full grow items-center justify-center',
  },
  variants: {
    // (a route that scrolls the whole page keeps the wrapper in the document flow)
    scrollable: { false: { base: 'flex flex-col overflow-auto' } },
    padded: { true: { base: 'mt-(--navHeight)' } },
    // (no transition before mount, so the first paint does not slide in)
    mounted: {
      true: { base: '[transition-property:margin,transform] duration-150 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none motion-reduce:duration-0' },
    },
  },
  defaultVariants: { scrollable: false, padded: false, mounted: false },
})

/** Classes for the PageWrapper's parts, merged over `pageWrapperTheme` */
export type IPageWrapperUi = Partial<Record<keyof typeof pageWrapperTheme.slots, string>>
