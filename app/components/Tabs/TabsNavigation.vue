<script setup lang="ts">
// Types
import type { ITabProps } from './types/tab-props.type'
import type { ITabsProps } from './types/tabs-props.type'
import type { useTabsUtils } from './composables/useTabsUtils'
import { tabsContextKey } from './composables/useTabsUtils'

// Theme
import type { TabsSize, TabsVariant } from './tabs.theme'
import { getTabsUi } from './tabs.theme'

// Functions
import { rovingTarget } from '../../functions/roving-target'

type IProps = {
  modelValue?: string | number
  tabs: ReturnType<typeof useTabsUtils>['navigation']['value']
  label?: string
  activationMode?: ITabsProps['activationMode']
  /** Defaults to the surrounding Tabs' `variant` */
  variant?: TabsVariant
  /** Defaults to the surrounding Tabs' `size` */
  size?: TabsSize
  ui?: ITabsProps['ui']
}

const props = defineProps<IProps>()
const tabsContext = inject(tabsContextKey, undefined)
const variant = computed(() => props.variant ?? tabsContext?.variant.value)
const size = computed(() => props.size ?? tabsContext?.size.value ?? 'md')

// Layout
const model = defineModel<string | number>()
const listEl = useTemplateRef<HTMLDivElement>('listEl')
const focusedId = ref<number>()
const enabledTabs = computed(() => props.tabs.filter((tab, index) => !tab.props.btnProps?.(model.value === tab.name, index)?.disabled))
const entryId = computed(() => focusedId.value ?? enabledTabs.value.find(tab => tab.name === model.value)?.id ?? enabledTabs.value[0]?.id)

function focusTab(tab: IProps['tabs'][number]) {
  focusedId.value = tab.id
  const element = listEl.value?.ownerDocument.getElementById(tab.tabId)
  element?.focus({ preventScroll: true })
  scrollTabIntoView(element)
}

function scrollTabIntoView(element?: HTMLElement | null) {
  const container = listEl.value?.parentElement
  if (!container || !element || container.scrollWidth <= container.clientWidth) {
    return
  }

  const containerRect = container.getBoundingClientRect()
  const tabRect = element.getBoundingClientRect()
  const edgePadding = 36

  if (tabRect.left < containerRect.left + edgePadding) {
    container.scrollLeft = Math.max(0, container.scrollLeft + tabRect.left - containerRect.left - edgePadding)
  } else if (tabRect.right > containerRect.right - edgePadding) {
    container.scrollLeft += tabRect.right - containerRect.right + edgePadding
  }
}

function scrollActiveTabIntoView() {
  const activeTab = props.tabs.find(tab => tab.name === model.value)
  if (!activeTab) {
    return
  }

  scrollTabIntoView(listEl.value?.ownerDocument.getElementById(activeTab.tabId))
}

function selectTab(tab: IProps['tabs'][number]) {
  if (enabledTabs.value.some(enabled => enabled.id === tab.id)) {
    model.value = tab.name
  }
}

function getButtonProps(tab: IProps['tabs'][number], index: number) {
  const trigger = ui.value.trigger

  return {
    // The tab look: the theme's `trigger` merged over Btn's own classes, without Btn's hover tint
    'size': size.value,
    'noUppercase': true,
    'noDim': true,
    'ripple': false,
    'disableStyle': 'flat' as const,
    'ui': {
      containerClass: ({ defaults }: { defaults: { all: string } }) => `${defaults.all} ${trigger}`,
      focusHelperClass: () => 'hidden',
    },
    ...tab.props.btnProps?.(model.value === tab.name, index),
    'id': tab.tabId,
    'role': 'tab',
    'type': 'button' as const,
    'to': undefined,
    'aria-controls': tab.panelId,
    'aria-selected': model.value === tab.name,
    'data-slot': 'trigger',
    'data-state': model.value === tab.name ? 'active' : 'inactive',
    'tabindex': entryId.value === tab.id ? 0 : -1,
    'onFocus': () => {
      focusedId.value = tab.id
      if (props.activationMode === 'automatic') {
        selectTab(tab)
      }
    },
    'onClick': () => selectTab(tab),
  }
}

function handleKeydown(event: KeyboardEvent) {
  const element = (event.target as HTMLElement).closest<HTMLElement>('[role="tab"]')
  if (!element || element.closest('[role="tablist"]') !== listEl.value) {
    return
  }
  const tabs = enabledTabs.value
  const index = tabs.findIndex(tab => tab.tabId === element.id)
  const next = rovingTarget(tabs, index, event, { orientation: 'horizontal', el: listEl.value })
  if (next) {
    event.preventDefault()
    focusTab(next)
  }
}

useEventListener(listEl, 'keydown', handleKeydown)
useEventListener(listEl, 'focusout', event => {
  if (!listEl.value?.contains(event.relatedTarget as Node | null)) {
    focusedId.value = undefined
  }
})
watch([() => model.value, enabledTabs], () => {
  if (focusedId.value !== undefined && !enabledTabs.value.some(tab => tab.id === focusedId.value)) {
    focusedId.value = undefined
    if (listEl.value?.contains(listEl.value.ownerDocument.activeElement)) {
      nextTick(() => {
        const next = enabledTabs.value.find(tab => tab.name === model.value) ?? enabledTabs.value[0]
        if (next) {
          focusTab(next)
        }
      })
    }
  }
})
watch(() => model.value, () => {
  scrollActiveTabIntoView()
}, { flush: 'post' })
onMounted(() => {
  nextTick(scrollActiveTabIntoView)
})

// Styles
const ui = computed(() => getTabsUi(props.ui, { variant: variant.value }))

function getLabel(tab: ITabProps) {
  if (typeof tab.label === 'function') {
    return tab.label()
  }

  return tab.label
}
</script>

<template>
  <HorizontalScroller
    :arrow-tabindex="-1"
    :content-tabindex="-1"
    data-slot="navigation"
    :class="ui.navigation"
    :ui="{
      contentClass: () => '',
    }"
  >
    <div
      ref="listEl"
      role="tablist"
      :aria-label="label ?? $t('tabs.label')"
      aria-orientation="horizontal"
      data-slot="list"
      :class="ui.list"
    >
      <slot
        v-for="(tab, idx) in tabs"
        :key="tab.id"
        :idx
        :name="`${tab.name}-label`"
        :btn-class="ui.trigger"
        :btn-props="getButtonProps(tab, idx)"
        :change-fn="() => selectTab(tab)"
      >
        <Btn
          :icon="tab.props.icon"
          no-press-effect
          :label="getLabel(tab.props) ?? tab.name"
          v-bind="getButtonProps(tab, idx)"
        />
      </slot>
    </div>
  </HorizontalScroller>
</template>
