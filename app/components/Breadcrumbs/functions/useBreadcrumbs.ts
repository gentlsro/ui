import { uiConfig } from '$uiConfig'
import { isNil } from '#layers/utilities/shared/utils/object-path'

// Types
import type { IBreadcrumb } from '../types/breadcrumb.type'

// Injections
import { breadcrumbsKey } from '../provide/breadcrumbs.provide'

const pageTitleKey = Symbol('pageTitle')

export function useBreadcrumbs(
  breadcrumbsRef?: MaybeRefOrGetter<IBreadcrumb[]>,
  options?: {
    useLastBreadcrumbAsTitle?: boolean
    title?: MaybeRefOrGetter<string>
    trigger?: MaybeRefOrGetter<any>
  },
) {
  const { $i18n } = useNuxtApp()

  const {
    useLastBreadcrumbAsTitle = uiConfig.breadcrumbs.misc.useLastBreadcrumbAsTitle,
    title,
    trigger,
  } = options ?? {}

  const pageTitle = injectLocal(pageTitleKey, ref<string>())
  const injectedBreadcrumbs = injectLocal(breadcrumbsKey, ref([])) as Ref<IBreadcrumb[]>

  provideLocal(pageTitleKey, pageTitle)
  provideLocal(breadcrumbsKey, injectedBreadcrumbs)

  // Bumped on refresh, so labels reading non-reactive state resolve again
  const refreshCount = ref(0)

  function refresh() {
    if (breadcrumbsRef) {
      injectedBreadcrumbs.value = toValue(breadcrumbsRef)
    }

    refreshCount.value++
  }

  // Set before the title resolves, so the server renders it as well
  refresh()

  const resolvedTitle = computed(() => {
    void refreshCount.value

    if (!isNil(title)) {
      return toValue(title)
    }

    if (!useLastBreadcrumbAsTitle) {
      return
    }

    // A translating function label tracks the locale through `t`
    const label = injectedBreadcrumbs.value?.at(-1)?.label
    const lastLabel = typeof label === 'function' ? label() : label

    return lastLabel ? String(lastLabel) : undefined
  })

  // Only the call setting the breadcrumbs or a title owns the page title. A
  // read-only call (`Breadcrumbs`, a layout sharing the ref) must neither
  // override that title nor keep a left page's crumb as the title
  const isTitleOwner = !!breadcrumbsRef || !isNil(title)

  if (isTitleOwner) {
    // Registered once in the setup scope, so the entry leaves with the owner
    useHead({ title: resolvedTitle })

    watch(resolvedTitle, value => {
      if (!isNil(title) || value) {
        pageTitle.value = value
      }
    }, { immediate: true })
  }

  if (trigger) {
    watch(trigger, refresh)
  }

  // A getter may build the breadcrumbs from translations
  watch($i18n.locale, refresh)

  return { breadcrumbs: injectedBreadcrumbs, pageTitle, refresh }
}
