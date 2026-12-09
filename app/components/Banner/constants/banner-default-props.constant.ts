type IBannerVariant = 'none' | 'info' | 'warning' | 'error' | 'success'

export const BANNER_DEFAULT_PROPS = {
  ui: {
    badgeClass(payload: {
      variant: IBannerVariant
    }) {
      const { variant: variantProp } = payload

      const base = 'flex h-5 min-w-5 items-center justify-center rounded-custom px-1.5 shadow-sm'
      const ring = 'ring-2 ring-white dark:ring-darker'
      const font = 'font-mono text-[0.625rem] leading-none font-semibold text-white tabular-nums'
      const position = 'absolute -top-2 -right-1.5'

      // Variants
      let variant = ''

      const none = 'bg-neutral-500'
      const info = 'bg-info'
      const warning = 'bg-warning'
      const error = 'bg-danger'
      const success = 'bg-positive'

      const variants = {
        none,
        info,
        warning,
        error,
        success,
      } as const

      variant = variants[variantProp]

      return {
        base,
        ring,
        font,
        position,
        variants,
        all: `${base} ${ring} ${font} ${position} ${variant}`,
      } as const
    },

    containerClass(payload: {
      variant: IBannerVariant
      outlined: boolean
    }) {
      const { variant: variantProp, outlined: outlinedProp } = payload

      const base = 'relative flex gap-x-2.5 items-start rounded-lg px-3 py-2.5 text-sm'
      const font = 'text-neutral-800 dark:text-neutral-100'
      const outlined = '[&.is-outlined]:border-1 [&.is-outlined]:border-solid [&.is-outlined]:bg-white [&.is-outlined]:dark:bg-darker [&.is-outlined]:shadow-sm'
      const dismissable = '[&.is-dismissable]:cursor-pointer [&.is-dismissable]:pr-9 [&.is-dismissable]:transition-colors'

      // Variants
      let variant = ''

      const noVariantContainer = 'bg-neutral-500/8 ring-1 ring-inset ring-neutral-500/15 dark:bg-neutral-400/10 dark:ring-neutral-400/15 [&.is-dismissable]:hover:bg-neutral-500/12'
      const noVariantOutlinedContainer = 'border-neutral-500/25 dark:border-neutral-400/25'

      const infoContainer = 'bg-info/10 ring-1 ring-inset ring-info/25 dark:bg-info/15 dark:ring-info/30 [&.is-dismissable]:hover:bg-info/20'
      const infoContainerOutlined = 'border-info/55 [&.is-dismissable]:hover:bg-info/5'

      const warningContainer = 'bg-warning/10 ring-1 ring-inset ring-warning/25 dark:bg-warning/15 dark:ring-warning/30 [&.is-dismissable]:hover:bg-warning/20'
      const warningContainerOutlined = 'border-warning/55 [&.is-dismissable]:hover:bg-warning/5'

      const errorContainer = 'bg-danger/10 ring-1 ring-inset ring-danger/25 dark:bg-danger/15 dark:ring-danger/30 [&.is-dismissable]:hover:bg-danger/20'
      const errorContainerOutlined = 'border-danger/55 [&.is-dismissable]:hover:bg-danger/5'

      const successContainer = 'bg-positive/12 ring-1 ring-inset ring-positive/30 dark:bg-positive/15 [&.is-dismissable]:hover:bg-positive/22'
      const successContainerOutlined = 'border-positive/65 [&.is-dismissable]:hover:bg-positive/5'

      const variants = {
        none: noVariantContainer,
        noneOutlined: noVariantOutlinedContainer,
        info: infoContainer,
        infoOutlined: infoContainerOutlined,
        warning: warningContainer,
        warningOutlined: warningContainerOutlined,
        error: errorContainer,
        errorOutlined: errorContainerOutlined,
        success: successContainer,
        successOutlined: successContainerOutlined,
      } as const

      variant = outlinedProp ? variants[`${variantProp}Outlined`] : variants[variantProp]

      return {
        base,
        font,
        outlined,
        dismissable,
        variants,
        all: `${base} ${font} ${outlined} ${dismissable} ${variant}`,
      } as const
    },

    iconClass(payload: {
      variant: IBannerVariant
    }) {
      const { variant: variantProp } = payload

      const base = 'h-5 w-5 shrink-0 self-start mt-0.5'

      // Icon
      let icon = ''

      const noneIcon = 'i-tabler:info-circle text-neutral-500 dark:text-neutral-400'
      const infoIcon = 'i-tabler:info-circle text-info'
      const warningIcon = 'i-tabler:alert-triangle text-warning'
      const errorIcon = 'i-tabler:circle-x text-danger'
      const successIcon = 'i-tabler:circle-check text-positive'

      const icons = {
        none: noneIcon,
        info: infoIcon,
        warning: warningIcon,
        error: errorIcon,
        success: successIcon,
      } as const

      icon = icons[variantProp]

      const centered = '[.banner.is-icon-center_&]:self-center [.banner.is-icon-center_&]:mt-0'

      return {
        base,
        icons,
        centered,
        all: `${base} ${icon} ${centered}`,
      } as const
    },

    labelClass() {
      const base = 'flex-1 min-w-0 py-0.5 leading-5 break-words'

      return {
        base,
        all: `${base}`,
      } as const
    },

    dismissClass() {
      const base = 'i-lucide:x absolute right-3 top-3.5 h-4 w-4 text-neutral-400 transition-colors'
      const hover = 'group-hover/banner:text-neutral-700 dark:group-hover/banner:text-neutral-200'
      const centered = '[.banner.is-icon-center_&]:top-1/2 [.banner.is-icon-center_&]:-translate-y-1/2'

      return {
        base,
        hover,
        centered,
        all: `${base} ${hover} ${centered}`,
      } as const
    },
  },
}
