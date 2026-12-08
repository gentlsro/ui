<script setup lang="ts" vapor>
import { uiConfig } from '$uiConfig'

// Types
import type { IBreadcrumb } from './types/breadcrumb.type'
import type { IBreadcrumbsProps } from './types/breadcrumbs-props.type'

// Functions
import { useBreadcrumbs } from './functions/useBreadcrumbs'

// Constants
import { BUTTON_PRESET } from '../Button/constants/button-preset.constant'

// Theme
import { breadcrumbsTheme } from './breadcrumbs.theme'

const props = withDefaults(defineProps<IBreadcrumbsProps>(), {
  ...getComponentProps('breadcrumbs'),
})

// Utils
const { breadcrumbs } = useBreadcrumbs()

const mergedProps = computed(() => {
  return getComponentMergedProps('breadcrumbs', props)
})

// Layout
const usedBreadcrumbs = computed(() => props.breadcrumbs ?? breadcrumbs.value)

const breadcrumbsItems = computed<IBreadcrumb[]>(() => {
  const homePathSource = props.homePath ?? uiConfig.breadcrumbs.home.path
  const homePath = typeof homePathSource === 'function'
    ? homePathSource()
    : homePathSource

  const homeLabelSource = uiConfig.breadcrumbs.home.label
  const homeLabel = typeof homeLabelSource === 'function'
    ? homeLabelSource()
    : homeLabelSource

  // The home crumb is icon-only by default, so its destination names it
  const homeBreadcrumb = uiConfig.breadcrumbs.home.component
    ? { component: uiConfig.breadcrumbs.home.component }
    : {
        to: homePath,
        icon: uiConfig.breadcrumbs.home.icon,
        label: uiConfig.breadcrumbs.home.label,
        ...(homeLabel ? {} : { 'aria-label': $t('general.home') }),
      }

  return [homeBreadcrumb, ...usedBreadcrumbs.value]
})

// Styles
const theme = breadcrumbsTheme()

const ui = computed(() => {
  const own = mergedProps.value?.ui

  return {
    base: theme.base({ class: own?.base }),
    nav: theme.nav({ class: own?.nav }),
    list: theme.list({ class: own?.list }),
    item: theme.item({ class: own?.item }),
    separator: theme.separator({ class: [BUTTON_PRESET.CHEVRON_RIGHT.icon, own?.separator] }),
    link: theme.link({ class: own?.link }),
  }
})
</script>

<template>
  <div
    data-slot="breadcrumbs"
    :class="ui.base"
  >
    <nav
      v-if="breadcrumbsItems.length > 1"
      :aria-label="$t('breadcrumbs.label')"
      data-slot="nav"
      :class="ui.nav"
    >
      <HorizontalScroller
        class="min-w-0 flex-1"
        :ui="{ contentClass: ({ defaults }) => `${defaults.all} min-w-0 items-center` }"
      >
        <ol
          data-slot="list"
          :class="ui.list"
        >
          <li
            v-for="(breadcrumb, idx) in breadcrumbsItems"
            :key="idx"
            data-slot="item"
            :class="ui.item"
          >
            <span
              v-if="idx > 0"
              aria-hidden="true"
              data-slot="separator"
              :class="ui.separator"
            />

            <Component
              :is="breadcrumb.component"
              v-if="breadcrumb.component"
            />

            <Btn
              v-else
              v-bind="breadcrumb"
              no-active-link
              size="sm"
              no-truncate
              no-uppercase
              data-slot="link"
              :aria-current="idx === breadcrumbsItems.length - 1 ? 'page' : undefined"
              :no-dim="idx === breadcrumbsItems.length - 1"
              :class="ui.link"
            />
          </li>
        </ol>
      </HorizontalScroller>

      <slot name="append" />
    </nav>

    <slot name="right" />
  </div>
</template>
