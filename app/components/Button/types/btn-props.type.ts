import type { AllowedComponentProps, CSSProperties } from 'vue'

// Types
import type { IBtnUi } from '../btn.theme'
import type { ITooltipProps } from '../../Tooltip/types/tooltip-props.type'
import type { IUILinkProps } from '../../Link/types/link-props.type'

// Constants
import type { ButtonPresetDefaults } from '../constants/button-preset.constant'
import type { BTN_DEFAULT_PROPS, BTN_LABEL_BREAKPOINTS } from '../constants/btn-default-props.constant'

export type CustomPresets = Record<string, { icon: string, color: string }>

// eslint-disable-next-line ts/consistent-type-definitions
export interface BtnPresetRegistry {}

/** Built-in preset names plus keys of optional `presets` (merged with `BUTTON_PRESET` at runtime). */
type BtnPresetKey<T extends CustomPresets>
  = | keyof ButtonPresetDefaults
    | keyof BtnPresetRegistry
    | (string extends keyof T ? never : keyof T)

export type INavigation = Pick<IUILinkProps, 'disabled' | 'download' | 'exact' | 'external' | 'replace' | 'to' | 'target' | 'rel'
  | 'prefetch' | 'noPrefetch' | 'prefetchOn' | 'navigateToOptions'>

export type IBtnNavigationProps = INavigation & {
  /**
   * When true, the button will not receive route active classes
   */
  noActiveLink?: boolean

  /**
   * When true, the button will not have an underline
   */
  noUnderline?: boolean

  /**
   * The native `type` of the button
   */
  type?: 'button' | 'submit' | 'reset'
}

export type IBtnProps<T extends CustomPresets = Record<string, never>> = IBtnNavigationProps & {
  /**
   * Alignment of the button content
   */
  align?: 'left' | 'center' | 'right'

  /**
   * Whether the button is disabled
   */
  disabled?: boolean

  /**
   * Defines the style of the button when it's disabled
   */
  disableStyle?: 'filled' | 'flat'

  /**
   * The icon of the button
   */
  icon?: ClassType

  /**
   * The label of the button
   */
  label?: string | null | number | false | (() => string | number | undefined | false)

  /**
   * The container size from which the label is shown; below it the button is
   * icon-only. Follows the nearest `@container` like Tailwind's `@…:` classes;
   * without one the label always shows.
   *
   * Example: '2xl' -> the label shows in containers 42rem wide or wider
   */
  labelBreakpoint?: typeof BTN_LABEL_BREAKPOINTS[number]

  /**
   * The type of loader to use
   */
  loaderVariant?: 'inline' | 'block'

  /**
   * Whether the button is loading
   */
  loading?: boolean

  /**
   * The color of the loading indicator
   */
  loadingColor?: string

  /**
   * The native `name` of the button
   */
  name?: string | null

  /**
   * When true, the button will not be bold
   */
  noBold?: boolean

  /**
   * When true, the button will not be dimmed
   */
  noDim?: boolean

  /**
   * When true, the button will not have a hover effect
   */
  noHoverEffect?: boolean

  /**
   * When true, pressing the button does not push it in (shrink and deepen its tint)
   */
  noPressEffect?: boolean

  /**
   * Preserve the supplied casing (default). Set to false to uppercase the label.
   */
  noUppercase?: boolean

  /**
   * When true, the button will not truncate the label
   */
  noTruncate?: boolean

  /**
   * When true, the button will be outlined (= will have a border)
   */
  outlined?: boolean

  /**
   * The preset of the button
   */
  preset?: BtnPresetKey<T>

  /**
   * Preset map: full `BUTTON_PRESET` (e.g. layer defaults) or extra entries merged on top of `BUTTON_PRESET`
   */
  presets?: T | ButtonPresetDefaults

  /**
   * Whether a click plays a ripple from the click point (off by default: a press pushes the button in instead)
   */
  ripple?: boolean

  /**
   * Whether the button should be round
   */
  round?: boolean

  /**
   * Whether the button should be rounded
   *
   * @default true
   */
  rounded?: boolean

  /**
   * The size of the button
   *
   * @default 'md'
   */
  size?: 'xs' | 'xm' | 'sm' | 'md' | 'lg' | 'auto'

  /**
   * Whether the button should be stacked ~ the icon is on top of the label (vertically)
   */
  stacked?: boolean

  /**
   * Tooltip configuration
   */
  tooltip?: {
    label?: string
    props?: Partial<ITooltipProps> & AllowedComponentProps
  }

  /**
   * Tailwind classes by part. For example, `{ base: 'rounded-full', label: 'font-semibold' }`.
   * Class strings merge after existing callbacks. Inline styles keep normal CSS precedence.
   */
  ui?: IBtnUi & {
    /**
     * Class applied to the container (button element)
     */
    containerClass?: (payload: {
      defaults: ReturnType<typeof BTN_DEFAULT_PROPS['ui']['containerClass']>
    }) => ClassType

    /**
     * Style applied to the container
     */
    containerStyle?: () => CSSProperties

    /**
     * Classes applied to the icon
     */
    iconClass?: (payload: {
      defaults: ReturnType<typeof BTN_DEFAULT_PROPS['ui']['iconClass']>
    }) => ClassType

    /**
     * Style applied to the icon
     */
    iconStyle?: () => CSSProperties

    /**
     * Classes applied to the label
     */
    labelClass?: (payload: {
      defaults: ReturnType<typeof BTN_DEFAULT_PROPS['ui']['labelClass']>
    }) => ClassType

    /**
     * Style applied to the label
     */
    labelStyle?: () => CSSProperties

    /**
     * Style applied to the label
     *
     * Note: You should probably not use this, this is for special cases when
     * we are not able to pass actual function (= maybe we are passing some JSON-ified style object)
     */
    labelStyleObj?: CSSProperties

    /**
     * Classes applied to the focus helper
     */
    focusHelperClass?: (payload: {
      defaults: ReturnType<typeof BTN_DEFAULT_PROPS['ui']['focusHelperClass']>
    }) => ClassType

    /**
     * Style applied to the focus helper
     */
    focusHelperStyle?: () => CSSProperties

    /**
     * Classes applied to the loading overlay
     */
    loadingClass?: (payload: {
      defaults: ReturnType<typeof BTN_DEFAULT_PROPS['ui']['loadingClass']>
    }) => ClassType

    /**
     * Style applied to the loading overlay
     */
    loadingStyle?: () => CSSProperties

    /**
     * Classes applied to the loader
     */
    loaderClass?: (payload: {
      defaults: ReturnType<typeof BTN_DEFAULT_PROPS['ui']['loaderClass']>
    }) => ClassType

    /**
     * Style applied to the loader
     */
    loaderStyle?: () => CSSProperties
  }
}
