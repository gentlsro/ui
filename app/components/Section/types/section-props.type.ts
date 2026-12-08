// Types
import type { IHeadingProps } from '../../Typography/types/heading-props.type'

// Theme
import type { ISectionUi } from '../section.theme'

export type ISectionProps = {
  /**
   * When true, the section will have a border.
   */
  bordered?: boolean

  /**
   * When true, no padding will be applied to the section.
   */
  dense?: boolean

  /**
   * The props to pass to the heading
   */
  headingProps?: Partial<IHeadingProps>

  /**
   * Flag to indicate if the section is loading
   */
  loading?: boolean

  /**
   * The subtitle of the section
   */
  subtitle?: string | number | false | null

  /**
   * The title of the section
   */
  title?: string | number | false | null

  /**
   * The element to use for the header
   */
  titleElement?: 'h6' | 'h5' | 'h4' | 'h3' | 'h2' | 'h1' | string

  /**
   * Renders the section as a `<fieldset>` with its title in a `<legend>`, so assistive tech announces the title as the
   * name of the group of fields inside
   */
  fieldset?: boolean

  /**
   * Classes for the parts (`base`, `legend`, `title`, `subtitle`, `content`, `loading`), merged over the theme: a class
   * that conflicts with a default replaces it
   */
  ui?: ISectionUi
}
