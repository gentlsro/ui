<script setup lang="ts" generic="T extends IItem = IItem">
import type { PivotExportFormat } from './types/pivot-export.type'
import { TABLE_EXPORTS_DEFAULT } from '../Table/constants/table-exports-default.constant'
import { usePivotStore } from './stores/pivot.store'
import { buildPivotCurrentViewExport } from './functions/pivot-build-current-view-export'
import { exportPivotData } from './functions/pivot-export-data'
import { PIVOT_MEASURE_ROW_FIELD } from './constants/pivot-measure-row.constant'

const {
  sourceData,
  displayRowFields,
  columns,
  displayTimeZone,
  groupKeyTypes,
  rows,
  visibleData,
  visibleValueColumns,
  visibleValueHeaderRows,
  valueLayout,
  promotedRowLabelLevelsById,
  state,
  labels,
} = usePivotStore<T>()

const { currentLocaleCode } = useLocale()

const raw = ref(false)
const isExporting = ref(false)

async function handleExport(format: PivotExportFormat) {
  isExporting.value = true

  try {
    const currentView = raw.value
      ? undefined
      : buildPivotCurrentViewExport({
          displayRowFields: displayRowFields.value,
          columnFields: columns.value,
          groupKeys: groupKeyTypes,
          rows: rows.value,
          visibleData: visibleData.value,
          visibleValueColumns: visibleValueColumns.value,
          visibleValueHeaderRows: visibleValueHeaderRows.value,
          valueLayout: valueLayout.value,
          promotedRowLabelLevelsById: promotedRowLabelLevelsById.value,
          collapsedGroupIds: state.value.collapsedGroupIds,
          localeIso: currentLocaleCode.value,
          labels: labels.value,
          formatCellValue: ({ value, row, dataType, format, localeIso }) => {
            return formatValue(value, row, {
              dataType,
              format,
              localeIso,
              timeZone: displayTimeZone.value,
              source: { type: 'component', name: 'PivotExportBtn' },
            })
          },
        })

    currentView?.rowHeaders.forEach(header => {
      if (header.field === PIVOT_MEASURE_ROW_FIELD) {
        header.label = $t('pivot.measureField')
      }
    })

    await exportPivotData({
      fileName: `data-${formatDatePattern(now(), 'YYYY-MM-DD HH:mm:ss')}`,
      format,
      raw: raw.value,
      rawData: sourceData.value,
      currentView,
    })
  } finally {
    isExporting.value = false
  }
}
</script>

<template>
  <Menu>
    <template #trigger="{ props }">
      <Btn
        icon="i-lucide:download"
        class="rounded-lg px-2! font-medium text-muted hover:bg-hover hover:text-ink aria-expanded:bg-hover aria-expanded:text-ink"
        no-dim
        no-uppercase
        size="sm"
        :label="$t('table.export', 1)"
        :loading="isExporting"
        v-bind="props"
      >
        <div
          class="i-lucide:chevron-down size-3.5 opacity-60"
          aria-hidden="true"
        />
      </Btn>
    </template>

    <Toggle
      v-model="raw"
      :label="$t('pivot.rawData')"
      size="sm"
    />

    <Separator />

    <Btn
      v-for="exportDefinition in TABLE_EXPORTS_DEFAULT"
      :key="exportDefinition.id"
      :label="exportDefinition.label"
      :icon="exportDefinition.icon"
      :loading="isExporting"
      align="left"
      no-uppercase
      @click="handleExport(exportDefinition.id as PivotExportFormat)"
    />
  </Menu>
</template>
