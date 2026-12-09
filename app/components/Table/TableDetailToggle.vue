<script setup lang="ts" vapor>
// Store
import { useTableStore } from './stores/table.store'

type IProps = {
  row: IItem
  index: number

  /** Card view: the toggle in the card's corner */
  card?: boolean
}

const props = defineProps<IProps>()

const { rowKey, expandedKeys, classes, canExpandRow, getDetailId, getRowLabel, expandRow } = useTableStore()

const key = computed(() => String(get(props.row, rowKey.value)))
const isOpen = computed(() => expandedKeys.value.some(item => String(item) === key.value))

const label = computed(() => {
  const row = getRowLabel(props.row, props.index)

  return isOpen.value ? $t('table.hideDetails', { row }) : $t('table.showDetails', { row })
})

function handleClick(ev: MouseEvent) {
  // Not the row's click as well (`trigger: 'row'` would toggle twice) or the card's (it selects)
  ev.stopPropagation()
  expandRow(key.value)
}
</script>

<template>
  <button
    v-if="props.index >= 0 && canExpandRow(props.row)"
    type="button"
    :data-slot="card ? 'card-detail-toggle' : 'detail-toggle'"
    :class="card ? classes.cardDetailToggle : classes.detailToggle"
    :data-detail-for="key"
    :aria-expanded="isOpen ? 'true' : 'false'"
    :aria-controls="isOpen ? getDetailId(key) : undefined"
    :aria-label="label"
    @click="handleClick"
    @dblclick.stop
  >
    <span
      class="icon size-4"
      :class="[
        card ? 'i-lucide:chevron-down' : 'i-lucide:chevron-right',
        isOpen && (card ? 'rotate-180' : 'rotate-90'),
      ]"
      aria-hidden="true"
    />
  </button>
</template>
