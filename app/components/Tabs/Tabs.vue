<script setup lang="ts">
// Types
import type { ITabsProps } from './types/tabs-props.type'

// Functions
import { tabsContextKey, useTabsUtils } from './composables/useTabsUtils'

// Theme
import { getTabsUi } from './tabs.theme'

const props = withDefaults(defineProps<ITabsProps>(), {
  ...getComponentProps('tabs'),
})

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('tabs', props)
})

// Styles
const ui = computed(() => getTabsUi(mergedProps.value.ui, { variant: props.variant }))

// Layout
const sourceModel = defineModel<string | number>()
const tabs = useTabsUtils(props, sourceModel)
const { model, navigation, syncOrder } = tabs
const panelsEl = ref<HTMLElement>()
const navigationEl = ref<HTMLElement>()

provide(tabsContextKey, {
  registerTab: tabs.registerTab,
  hasNavigation: computed(() => !props.noNav),
  tabClass: computed(() => ui.value.tab),
  panelClass: computed(() => ui.value.panel),
  variant: computed(() => props.variant),
  size: computed(() => props.size),
})

// The navigation renders through TabsDeferredSlot, so its tabs and model are read after the declarations register.
// Keyed Vapor slot moves can happen without updating this owner. Follow the
// declarations' DOM order so the navigation also handles moves through wrappers.
useMutationObserver(panelsEl, syncOrder, { childList: true, subtree: true })
onMounted(() => {
  syncOrder()
  // Declarations register first for matching SSR/hydration. Once both stable
  // wrappers exist, navigation belongs first in the actual keyboard DOM order.
  if (panelsEl.value && navigationEl.value) {
    panelsEl.value.before(navigationEl.value)
  }
})
</script>

<template>
  <div
    data-slot="tabs"
    :data-variant="variant ?? 'underline'"
    :class="ui.base"
  >
    <div
      ref="panelsEl"
      data-slot="panels"
      :class="ui.panels"
    >
      <slot />
    </div>
    <div
      ref="navigationEl"
      data-slot="header"
      :class="ui.header"
    >
      <TabsDeferredSlot>
        <slot
          name="navigation"
          :ui="mergedProps.ui"
          :tabs="navigation"
        >
          <TabsNavigation
            v-if="!noNav"
            v-model="model"
            :tabs="navigation"
            :label="navigationLabel"
            :activation-mode="activationMode"
            :variant
            :size
            :ui="mergedProps.ui"
          />
        </slot>
      </TabsDeferredSlot>
    </div>
  </div>
</template>
