<script setup lang="ts" generic="T extends IItem = IItem">
// Models
import type { PivotItem } from './models/pivot-item.model'

// Functions
import { tableGroupValueKind } from '../Table/functions/table-group-value'
import {
  getPivotGroupingId,
  getPivotGroupingLabel,
  getPivotGroupingOptions,
  getPivotUsedGroupingIds,
} from './functions/pivot-configuration-grouping'

// Store
import { usePivotStore } from './stores/pivot.store'

type IProps = {
  item: PivotItem<T>
  /** The draft's items: a grouping another entry of the field has cannot be picked again */
  items: PivotItem<T>[]
}

const props = defineProps<IProps>()
const emit = defineEmits<{ change: [by: string] }>()

const { sourceData, currentLocaleCode } = usePivotStore<T>()

const options = computed(() => getPivotGroupingOptions(props.item, sourceData.value))
const selectedId = computed(() => getPivotGroupingId(props.item))
const usedIds = computed(() => new Set(getPivotUsedGroupingIds(props.items, props.item)))
const isNumber = computed(() => tableGroupValueKind(props.item) === 'number')

const bandWidth = ref(Number(/^band:([^:]+)/.exec(selectedId.value)?.[1]) || undefined) as Ref<number | undefined>

function applyBandWidth() {
  const by = `band:${bandWidth.value}`

  if (bandWidth.value && bandWidth.value > 0 && by !== selectedId.value && !usedIds.value.has(by)) {
    emit('change', by)
  }
}
</script>

<template>
  <div
    data-slot="grouping-options"
    class="pivot-configuration__no-drag ml-5 flex shrink-0 flex-col gap-1.5 rounded-custom bg-surface-muted p-0.5"
  >
    <div
      role="radiogroup"
      :aria-label="$t('pivot.groupingFor', { field: item._label })"
      class="flex flex-wrap gap-0.5"
    >
      <button
        v-for="option in options"
        :key="option.id"
        type="button"
        role="radio"
        :aria-checked="selectedId === option.id"
        :disabled="usedIds.has(option.id)"
        class="h-6 grow rounded-sm px-1.5 text-[0.6875rem] font-medium whitespace-nowrap transition-colors disabled:opacity-40"
        :class="selectedId === option.id ? 'bg-elevated text-ink shadow-xs' : 'text-subtle not-disabled:hover:text-ink'"
        @click="emit('change', option.id)"
      >
        {{ getPivotGroupingLabel(option, currentLocaleCode) }}
      </button>
    </div>

    <NumberInput
      v-if="isNumber"
      v-model="bandWidth"
      size="sm"
      :label="$t('table.groupCustomWidth')"
      :min="0"
      emit-on-blur
      @keydown.enter.prevent="applyBandWidth"
      @blur="applyBandWidth"
    />
  </div>
</template>
