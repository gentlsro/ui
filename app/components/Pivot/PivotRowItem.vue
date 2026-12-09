<script setup lang="ts" vapor generic="T extends IItem = IItem">
// Types
import type { IPivotRowItem } from './types/pivot-row-item.type'
import type { IPivotDataItem } from './types/pivot-data-item.type'

// Store
import { usePivotStore } from './stores/pivot.store'

type IProps = {
  row: IPivotDataItem<T>
}

const props = defineProps<IProps>()

const { classes, promotedRowLabelLevelsById, rowClickable, emits } = usePivotStore<T>()

const promotedLevels = computed(() => {
  return promotedRowLabelLevelsById.value.get(props.row.id) ?? []
})

function handleRowClick(ev: MouseEvent | KeyboardEvent) {
  if (!rowClickable.value) {
    return
  }

  emits.value.rowClick({ ev, row: props.row })
}

function handleRowKeydown(ev: KeyboardEvent) {
  // Keys pressed in descendants (the collapse button) keep their native action
  if (ev.target !== ev.currentTarget || !rowClickable.value) {
    return
  }

  ev.preventDefault()
  handleRowClick(ev)
}
</script>

<template>
  <div
    data-slot="row-item"
    class="pivot-row-item"
    :class="classes.rowItem"
    :data-kind="row.rowItem.kind"
    :data-clickable="rowClickable || undefined"
    :role="rowClickable ? 'group' : undefined"
    :tabindex="rowClickable ? 0 : undefined"
    :aria-label="rowClickable ? row.label : undefined"
    :aria-keyshortcuts="rowClickable ? 'Enter Space' : undefined"
    @click="handleRowClick"
    @keydown.enter.space="handleRowKeydown"
  >
    <PivotRowItemCell
      v-for="cell in row.rowItem.cells"
      :key="cell.id"
      :item="cell"
      :group-ids="row.groupIds"
      :group-path="row.groupPath"
      :promoted-levels="promotedLevels"
    />
  </div>
</template>
