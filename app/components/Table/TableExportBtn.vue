<script setup lang="ts" vapor>
// Types
import type { ITableExport } from './types/table-export.type'

// Store
import { useTableStore } from './stores/table.store'

// Constants
import { tableExportData } from './functions/table-export-data'

// Store
const {
  rows,
  visibleColumns,
  isExporting,
  exportData,
} = useTableStore()

async function handleExportData(exportDefinition: ITableExport) {
  isExporting.value = true

  try {
    await tableExportData({
      rows: rows.value,
      columns: visibleColumns.value.filter(col => !col.isHelperCol),
      exportDefinition,
    })
  } finally {
    isExporting.value = false
  }
}
</script>

<template>
  <Menu
    placement="bottom-end"
    :offset="4"
    class="min-w-40"
  >
    <template #trigger="{ props }">
      <Btn
        icon="i-lucide:download"
        class="table-export-btn rounded-lg px-2! font-medium text-muted hover:bg-hover hover:text-ink aria-expanded:bg-hover aria-expanded:text-ink"
        no-uppercase
        no-dim
        size="sm"
        :label="$t('table.export', 1)"
        label-breakpoint="2xl"
        :loading="isExporting"
        v-bind="props"
      >
        <div class="i-lucide:chevron-down size-3.5 opacity-60" />
      </Btn>
    </template>

    <Btn
      v-for="exportDefinition in exportData"
      :key="exportDefinition.id"
      :label="exportDefinition.label"
      :icon="exportDefinition.icon"
      :loading="isExporting"
      align="left"
      no-uppercase
      no-bold
      class="rounded-md"
      @click="handleExportData(exportDefinition)"
    />
  </Menu>
</template>
