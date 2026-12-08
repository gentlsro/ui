// Types
import type { ILoaderUi, LoaderSize } from '../loader.theme'

export type ILoaderProps = {
  /**
   * The loader variant
   */
  variant?: 'inline' | 'block'
}

export type ILoaderVariantProps = {
  /**
   * Classes added to the coloured part (`fill-danger`)
   */
  color?: string

  /**
   * A size preset or classes (`h-5 w-5`); `LoaderInline` also takes a number on the spacing scale (1 = 0.25rem)
   */
  size?: LoaderSize | number | (string & {})

  /**
   * Classes for the parts, merged over `loaderTheme`: `base` (the svg), `track` (the grey arcs of the block
   * spinner), `indicator` (the coloured part). One that conflicts with a default replaces it
   */
  ui?: ILoaderUi
}
