<script setup lang="ts">
import { ComparatorEnum } from '$comparatorEnum'
import { setQuickFilters } from './functions/table-quick-filter'
import type { TableColumn } from './models/table-column.model'

const props = defineProps<{
  column: TableColumn
  filter?: FilterItem
}>()

const emit = defineEmits<{ labels: [Map<string | number, string>] }>()

async function loadChoices() {
  const items = await props.column.getDistinctData?.(props.column) ?? []
  emit('labels', new Map(items.map(item => [item.id, item.label])))

  return items
}

function setSelection(value: unknown) {
  setQuickFilters(props.column, Array.isArray(value) && value.length ? [[ComparatorEnum.IN, value]] : [])
}
</script>

<template>
  <List
    :aria-label="column._label"
    :load-data="{ fnc: loadChoices, payloadKey: null, onSearch: false }"
    :search-config="{ enabled: true }"
    :selection="filter?.value ?? []"
    :selection-config="{ enabled: true, multi: true, emitKey: true, useCheckbox: true }"
    :sorting-config="{ enabled: false }"
    :ui="{ base: 'max-h-72 pb-1' }"
    @update:selection="setSelection"
  />
  <Btn
    v-if="filter"
    :label="$t('general.clearFilter')"
    size="sm"
    no-uppercase
    class="border-t border-line-soft text-primary-ink"
    @click="column.clearFilters()"
  />
</template>
