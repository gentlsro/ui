<script setup lang="ts" generic="T extends IItem = IItem">
// Models
import type { PivotItem } from './models/pivot-item.model'

// Functions
import { getPivotItemGroupedLabel } from './functions/pivot-configuration-grouping'
import { getPivotItemKey } from './functions/pivot-grouping'

// Store
import { usePivotStore } from './stores/pivot.store'

type IProps = {
  row: PivotItem<T>
  width?: string
  isMeasureColumn?: boolean
}

const props = defineProps<IProps>()

const { classes, noFilters, currentLocaleCode } = usePivotStore()

const headerLabel = computed(() => {
  if (props.isMeasureColumn) {
    return $t('pivot.measureField')
  }

  return getPivotItemGroupedLabel(props.row, currentLocaleCode.value)
})

// A resized PivotItem keeps its identity; the scalar prop carries width updates.
const width = computed(() => props.width ?? props.row.widthResolved)
</script>

<template>
  <div
    data-slot="row-header-cell"
    class="pivot-row-header-cell"
    :class="classes.rowHeaderCell"
    :style="{ width }"
    :data-pivot-row="getPivotItemKey(row)"
    :title="headerLabel"
  >
    <div class="flex min-h-9 w-full items-center gap-1 py-1">
      <span class="grow truncate">
        {{ headerLabel }}
      </span>

      <!-- Filter -->
      <PivotFilterBtn
        v-if="!isMeasureColumn && !noFilters"
        :item="row"
        size="auto"
      />
    </div>
  </div>
</template>
