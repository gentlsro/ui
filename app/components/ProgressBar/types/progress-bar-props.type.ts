// Types
import type { IProgressBarColor, IProgressBarUi } from '../progress-bar.theme'

export type IProgressBarProps = {
  /**
   * Semantic fill colour (`primary`, `secondary`, `positive`, `negative`, `warning`, `info`)
   */
  color?: IProgressBarColor

  /**
   * The progress of the progress bar, from 0 to 100
   */
  progress?: number

  /**
   * The label of the progress bar: a text, a formatter of the progress, or `false` for none. A text or formatter is
   * also the bar's `aria-valuetext`
   */
  label?: string | ((progress?: number) => string) | false

  /**
   * Classes for the parts, merged over `progressBarTheme`: `base` (the root), `track`, `bar`, `label`, `labelFill`.
   * One that conflicts with a default replaces it. A part given here replaces that part's class from the app config
   * (`progressBar.props.ui`)
   */
  ui?: IProgressBarUi
}
