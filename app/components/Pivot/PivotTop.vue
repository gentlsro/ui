<script setup lang="ts">
import PivotExportBtn from './PivotExportBtn.vue'

// Store
import { usePivotStore } from './stores/pivot.store'

type IProps = {
  /** The configuration button shows its name, for a top without a title */
  labelled?: boolean
}

defineProps<IProps>()

const {
  title,
  columns,
  filters,
  classes,
  resolvedLeftPanelWidth,
  isConfigurationOpen,
  noFilters,
  performanceWarning,
} = usePivotStore()

const triggerId = useId()
const drawerWidth = ref(600)
const hasMountedConfiguration = ref(false)
const ignoreClickOutside = computed(() => [
  '.pivot-performance-warning',
  `[data-pivot-config-trigger="${triggerId}"]`,
])

const titleStyle = computed(() => {
  if (!resolvedLeftPanelWidth.value) {
    return undefined
  }

  return {
    minWidth: `min(${resolvedLeftPanelWidth.value}, 45%)`,
  }
})

const hasTopFilters = computed(() => {
  return !noFilters.value && (
    columns.value.length > 0
    || filters.value.some(filter => !filter.usage.row && !filter.usage.column)
  )
})

watch(isConfigurationOpen, open => {
  if (open) {
    hasMountedConfiguration.value = true
  }
}, { immediate: true })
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
      :style="titleStyle"
    >
      <Btn
        size="sm"
        icon="i-material-symbols:tune-rounded size-5!"
        class="shrink-0"
        no-uppercase
        :label="labelled ? $t('general.configuration') : undefined"
        :aria-label="$t('general.configuration')"
        :aria-expanded="isConfigurationOpen"
        :tooltip="labelled ? undefined : { label: $t('general.configuration') }"
        :data-pivot-config-trigger="triggerId"
        :class="isConfigurationOpen ? 'bg-primary/12 text-primary' : undefined"
        @click="isConfigurationOpen = !isConfigurationOpen"
      />

      <!-- Title -->
      <h4
        v-if="title"
        class="pivot-top__title min-w-0 max-w-80 truncate"
        :title
      >
        {{ title }}
      </h4>
    </div>

    <!-- A confirmation raised by Apply lies below the Drawer, so the Drawer steps aside until it is answered;
    it stays open, so declining the confirmation returns to the same draft -->
    <Drawer
      v-model="isConfigurationOpen"
      v-model:width="drawerWidth"
      side="right"
      full-height
      close-on-click-outside
      :resizable-config="{ enabled: true }"
      :ignore-click-outside
      :ui="{
        containerClass: ({ defaults }) => `${defaults.all} gap-0! overflow-hidden`,
      }"
      data-slot="pivot-configuration-drawer"
      role="dialog"
      :aria-label="$t('pivot.configurePivot')"
      :class="{ 'invisible pointer-events-none': performanceWarning }"
    >
      <PivotConfiguration
        v-if="hasMountedConfiguration"
        :is-open="isConfigurationOpen"
        @submit="isConfigurationOpen = false"
        @close="isConfigurationOpen = false"
      />
    </Drawer>

    <!-- Filters -->
    <slot name="filters">
      <div
        v-if="hasTopFilters"
        class="flex min-w-0 flex-wrap items-center gap-2"
      >
        <PivotColumnFilters />
        <PivotFilters />
      </div>
    </slot>

    <!-- Actions -->
    <div class="ml-auto flex shrink-0 items-center gap-1">
      <PivotExportBtn />

      <!-- At the end of the row, after the export -->
      <slot name="append" />
    </div>
  </div>
</template>
