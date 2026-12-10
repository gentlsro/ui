<script setup lang="ts" vapor generic="T extends IItem = IItem">
// Models
import type { PivotItem } from './models/pivot-item.model'

// Store
import { usePivotStore } from './stores/pivot.store'

type IProps = {
  row: PivotItem<T>
  width?: string
  isMeasureColumn?: boolean
}

const props = defineProps<IProps>()

const { classes } = usePivotStore()

const headerLabel = computed(() => {
  if (props.isMeasureColumn) {
    return $t('pivot.measureField')
  }

  return props.row._label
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
    :data-pivot-row="String(row.field)"
    :title="headerLabel"
  >
    <div class="flex min-h-9 w-full items-center gap-1 py-1">
      <span class="grow truncate">
        {{ headerLabel }}
      </span>

      <!-- Filter -->
      <PivotFilterBtn
        v-if="!isMeasureColumn"
        :item="row"
        size="auto"
      />
    </div>
  </div>
</template>
