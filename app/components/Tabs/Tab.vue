<script setup lang="ts" vapor>
// Types
import type { ITabProps } from './types/tab-props.type'

// Functions
import { tabsContextKey } from './composables/useTabsUtils'

defineOptions({ name: 'Tab', inheritAttrs: false })

const props = withDefaults(defineProps<ITabProps>(), {
  ...getComponentProps('tab'),
})

// Layout
const tabs = inject(tabsContextKey, undefined)
const anchorEl = ref<HTMLElement>()
const registration = tabs?.registerTab(props, anchorEl)

const isActive = computed(() => registration?.isActive.value ?? true)
const isKeptAlive = computed(() => registration?.isKeptAlive.value ?? false)

onScopeDispose(() => {
  registration?.unregister()
})
</script>

<template>
  <span
    ref="anchorEl"
    hidden
    aria-hidden="true"
  />
  <div
    :id="registration?.panelId"
    data-slot="tab"
    :class="tabs?.tabClass.value"
    :data-state="isActive ? 'active' : 'inactive'"
    :role="tabs?.hasNavigation.value ? 'tabpanel' : undefined"
    :aria-labelledby="tabs?.hasNavigation.value ? registration?.tabId : undefined"
    :tabindex="tabs?.hasNavigation.value ? 0 : undefined"
    :hidden="!isActive"
  >
    <KeepAlive :include="isKeptAlive ? ['TabPanel'] : []">
      <TabPanel
        v-if="isActive"
        v-bind="$attrs"
        :class="tabs?.panelClass.value"
      >
        <slot :tab="props" />
      </TabPanel>
    </KeepAlive>
  </div>
</template>
