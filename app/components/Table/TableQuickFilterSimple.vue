<script setup lang="ts">
import { ComparatorEnum } from '$comparatorEnum'
import type { TableColumn } from './models/table-column.model'
import { setQuickFilters } from './functions/table-quick-filter'
import { useTableStore } from './stores/table.store'

const props = defineProps<{ column: TableColumn, filter?: FilterItem }>()
const emit = defineEmits<{ close: [] }>()
const { classes } = useTableStore()
const boolean = isBooleanDataType(props.column.dataType)
const text = ref<string | null | undefined>(boolean ? '' : props.filter?.value ?? '')

function apply(value?: string | boolean | null) {
  const comparator = boolean ? ComparatorEnum.IS : ComparatorEnum.CONTAINS
  setQuickFilters(props.column, [[comparator, typeof value === 'string' ? value.trim() : value]])
  emit('close')
}
</script>

<template>
  <div
    data-slot="quick-simple"
    :class="classes.quickRange"
  >
    <QueryBuilderBooleanInput
      v-if="boolean"
      :model-value="filter?.value"
      no-delete
      @update:model-value="apply"
    />
    <TextInput
      v-else
      v-model="text"
      size="sm"
      autofocus
      clearable
      :label="$t('table.containsText')"
      :error-takes-space="false"
      @enter="apply(text)"
    />
    <div class="flex items-center justify-between">
      <Btn
        size="xm"
        no-uppercase
        class="text-subtle pointer-coarse:min-h-8"
        :label="$t('general.clearFilter')"
        @click="apply()"
      />
      <Btn
        v-if="!boolean"
        size="xm"
        no-uppercase
        class="bg-primary px-3 text-on-primary pointer-coarse:min-h-8"
        :label="$t('general.apply')"
        @click="apply(text)"
      />
    </div>
  </div>
</template>
