import { tv } from '../../theme/tv'

/**
 * The YearMonthSelector's own parts; the field around them is InputWrapper's (`inputWrapperTheme`), so the `ui` prop
 * takes both maps. A class that conflicts with a default replaces it
 */
export const yearMonthSelectorTheme = tv({
  slots: {
    pickerIcon: 'i-lucide:calendar-days size-6 shrink-0 cursor-default text-muted group-data-[size=sm]/wrapper:size-4 group-data-[size=xs]/wrapper:size-3.5',
  },
  variants: {
    editable: { true: { pickerIcon: 'cursor-pointer' } },
  },
})

/** Classes for the YearMonthSelector's own parts, merged over `yearMonthSelectorTheme` */
export type IYearMonthSelectorUi = Partial<Record<keyof typeof yearMonthSelectorTheme.slots, string>>
