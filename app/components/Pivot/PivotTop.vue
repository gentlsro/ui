<script setup lang="ts" vapor>
import PivotExportBtn from './PivotExportBtn.vue'

// Store
import { usePivotStore } from './stores/pivot.store'

// Constants
import { PIVOT_DEFAULT_PROPS } from './constants/pivot-default-props.constant'

const {
  title,
  ui,
  resolvedLeftPanelWidth,
  isConfigurationOpen,
  performanceWarning,
} = usePivotStore()

// Styles - top
const topClass = computed(() => {
  return ui.value?.topClass?.({
    defaults: PIVOT_DEFAULT_PROPS.ui.topClass(),
  })
})

const topStyle = computed(() => {
  return ui.value?.topStyle?.()
})

// Styles - title
const titleClass = computed(() => {
  return ui.value?.titleClass?.({
    defaults: PIVOT_DEFAULT_PROPS.ui.titleClass(),
  })
})

const titleStyle = computed(() => {
  const style = ui.value?.titleStyle?.()

  return Object.assign({}, style, { width: resolvedLeftPanelWidth.value })
})
</script>

<template>
  <div
    class="pivot-top"
    :class="topClass"
    :style="topStyle"
  >
    <!-- Left -->
    <div
      :class="titleClass"
      :style="titleStyle"
    >
      <Menu
        v-model="isConfigurationOpen"
        :title="$t('general.configuration')"
        w="240"
        h="200"
        no-uplift
        placement="bottom-start"
        :ignore-click-outside="['.pivot-performance-warning']"
        :class="{ 'invisible pointer-events-none': performanceWarning }"
      >
        <template #trigger="{ props }">
          <Btn
            size="sm"
            icon="i-material-symbols:tune-rounded w-5! h-5!"
            :aria-label="$t('general.configuration')"
            :tooltip="{ label: $t('general.configuration') }"
            v-bind="props"
          >
            <!-- A confirmation raised by Apply lies below the Menu, so the Menu steps aside until it is answered;
            it stays open, so declining the confirmation returns to the same draft -->
          </Btn>
        </template>

        <PivotConfiguration
          :is-open="isConfigurationOpen"
          @submit="isConfigurationOpen = false"
        />
      </Menu>

      <!-- Title -->
      <h4
        v-if="title"
        class="pivot-top__title"
      >
        {{ title }}
      </h4>
    </div>

    <!-- Filters -->
    <slot name="filters">
      <div flex="~ gap-2 items-center">
        <PivotColumnFilters />
        <PivotFilters />
      </div>
    </slot>

    <!-- Actions -->
    <div
      m="l-auto"
      p="x-2 y-1"
    >
      <PivotExportBtn />
    </div>
  </div>
</template>
