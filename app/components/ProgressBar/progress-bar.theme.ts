// @unocss-include
import { tv } from '../../theme/tv'

/**
 * The ProgressBar look. The label stays readable over both parts by blending: a white `track`, a black `bar` as wide
 * as the progress and a full-width `tint` that screens them (white stays white, black takes the tint's colour), with
 * the dark label on top. The `ui` prop merges over these slots: a class that conflicts with a default replaces it
 * (`:ui="{ tint: 'bg-primary' }"` recolours the fill)
 */
export const progressBarTheme = tv({
  slots: {
    base: 'relative isolate flex h-8 rounded-custom',
    track: 'absolute z-1 h-full w-full bg-white',
    bar: 'absolute z-2 h-full bg-black',
    tint: 'absolute z-4 h-full w-full bg-positive mix-blend-screen',
    label: 'absolute top-1/2 left-1/2 z-5 -translate-1/2 whitespace-nowrap text-black',
  },
})

/** Classes for the ProgressBar's parts, merged over `progressBarTheme` */
export type IProgressBarUi = Partial<Record<keyof typeof progressBarTheme.slots, string>>
