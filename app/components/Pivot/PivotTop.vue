<script setup lang="ts" vapor>
import PivotExportBtn from './PivotExportBtn.vue'

// Store
import { usePivotStore } from './stores/pivot.store'

const {
  title,
  classes,
  resolvedLeftPanelWidth,
  isConfigurationOpen,
  performanceWarning,
} = usePivotStore()
</script>

<template>
  <div
    data-slot="top"
    class="pivot-top"
    :class="classes.top"
  >
    <!-- Left -->
    <div
      data-slot="title"
      :class="classes.title"
      :style="{ width: resolvedLeftPanelWidth }"
    >
      <Menu
        v-model="isConfigurationOpen"
        :title="$t('general.configuration')"
        :ui="{ base: 'h-200 w-240' }"
        no-uplift
        placement="bottom-start"
        :ignore-click-outside="['.pivot-performance-warning']"
        :class="{ 'invisible pointer-events-none': performanceWarning }"
      >
        <template #trigger="{ props }">
          <Btn
            size="sm"
            icon="i-material-symbols:tune-rounded size-5!"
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
      <div class="flex items-center gap-2">
        <PivotColumnFilters />
        <PivotFilters />
      </div>
    </slot>

    <!-- Actions -->
    <div class="ml-auto px-2 py-1">
      <PivotExportBtn />
    </div>
  </div>
</template>
