// Types
import type { IProgressBarColor, IProgressBarSize, IProgressBarUi } from '../progress-bar.theme'

/** What a `label` function receives after `progress`, which is undefined while indeterminate */
export type IProgressBarDetails = {
  /** The value clamped to `min`..`max`; null while indeterminate */
  value: number | null

  /** Where the value sits between `min` and `max`, from 0 to 100; null while indeterminate */
  percent: number | null
  min: number
  max: number
  indeterminate: boolean
}

export type IProgressBarProps = {
  /**
   * Semantic fill colour (`primary`, `secondary`, `positive`, `negative`, `warning`, `info`)
   */
  color?: IProgressBarColor

  /**
   * The value, between `min` and `max` (clamped). A missing value reads as `min`; `null` makes the bar indeterminate
   */
  progress?: number | null

  /**
   * The lowest value
   *
   * @default 0
   */
  min?: number

  /**
   * The highest value: `progress` 2 of `max` 5 fills 40%
   *
   * @default 100
   */
  max?: number

  /**
   * The task is under way but how far is unknown: an animated sweep (a gentle fade with reduced motion), no
   * `aria-valuenow`
   */
  indeterminate?: boolean

  /**
   * A second, lighter fill on the same scale as `progress`, such as media loaded ahead of playback
   */
  buffer?: number

  /**
   * The value text: a text, a formatter of the progress, `true` for the locale's percent (`75%`), or `false` / nothing
   * for none. It is also the bar's `aria-valuetext` (the percent when no text is shown). A formatter receives the
   * `progress` as given (undefined, never null, while indeterminate) and the resolved `details`. `boolean` comes first
   * so a bare `label` attribute reads as `true`
   */
  label?: boolean | string | ((progress: number | undefined, details: IProgressBarDetails) => string)

  /**
   * Where the value text sits: `inside` the bar (centred, `md` and `lg` only), on the `top` row opposite the caption,
   * or at the `end` after the bar. Defaults to `inside` where it fits, otherwise `top`
   */
  labelPosition?: 'inside' | 'top' | 'end'

  /**
   * The task's name, on a row above the bar. It also names the progress bar for screen readers
   */
  caption?: string

  /**
   * The bar's thickness: `xs` (4px) and `sm` (8px) thin bars, `md` (24px) and `lg` (32px) that fit a label inside
   *
   * @default 'lg'
   */
  size?: IProgressBarSize

  /**
   * Diagonal stripes over the fill; `animated` moves them (they hold still with reduced motion)
   */
  striped?: boolean | 'animated'

  /**
   * Splits the bar into this many equal steps, each filling in turn (2 or more), with the `buffer` split the same way.
   * An indeterminate bar ignores it
   */
  segments?: number

  /**
   * Colours by value: the fill takes the colour whose threshold is the highest the value has reached, on the scale of
   * `progress`, such as `{ warning: 80, negative: 95 }` for a quota
   */
  thresholds?: Partial<Record<NonNullable<IProgressBarColor>, number>>

  /**
   * Classes for the parts, merged over `progressBarTheme`: `base` (the root), `header`, `caption`, `value`, `track`
   * (the bar's box), `segment`, `buffer`, `bar` (the fill), `label`, `labelFill`. One that conflicts with a default
   * replaces it. A part given here replaces that part's class from the app config (`progressBar.props.ui`)
   */
  ui?: IProgressBarUi
}
