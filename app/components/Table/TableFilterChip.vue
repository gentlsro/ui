<script setup lang="ts">
import { isFilterValueValid } from '../QueryBuilder/functions/query-builder-validation'
import { tableFilterLabelFormat } from './functions/table-filter-label-format'

// Functions
import { useTableStore } from './stores/table.store'

type IProps = {
  filter: FilterItem
}

const props = defineProps<IProps>()

// Store
const { internalColumns, displayTimeZone } = useTableStore()

// Utils
const { currentLocaleCode } = useLocale()

// Layout
const menuEl = useTemplateRef('menuEl')
// (the whole chip opens the edit menu)
const chipEl = useTemplateRef<HTMLElement>('chipEl')
const itemEditEl = useTemplateRef('itemEditEl')

// We create a local copy of the filter to avoid triggering query params with every change
const {
  model: filterLocal,
  syncFromParent,
  syncToParent,
} = useRefReset(() => props.filter, { modifyFnc: val => new FilterItem(val) })

const formattedValue = computed(() => {
  return formatValue(
    props.filter.value,
    undefined,
    {
      dataType: props.filter.dataType,
      format: tableFilterLabelFormat(column.value, props.filter.format),
      localeIso: currentLocaleCode.value,
      source: { type: 'component', name: 'TableFilterChip' },
      timeZone: displayTimeZone.value,
    },
  )
})

const column = computed(() => {
  return internalColumns.value.find(col => col.field === props.filter.field)
})

function handleRemoveFilter() {
  const filterIdx = column.value?.filters.findIndex(f => f.id === props.filter.id) ?? -1

  if (filterIdx > -1 && column.value) {
    column.value.filters = column.value.filters.toSpliced(filterIdx, 1)
  }
}

async function handleSubmit() {
  const { field, comparator, value } = filterLocal.value
  if (field && comparator && isFilterValueValid(comparator, value)) {
    menuEl.value?.hide(true)
  }
}

function handleMenuBeforeShow() {
  syncFromParent()
}

function handleMenuBeforeHide() {
  if (!column.value) {
    return
  }

  syncToParent()

  column.value.filters = column.value.filters.filter(filter =>
    filter.nonInteractive || isFilterValueValid(filter.comparator, filter.value))
}
</script>

<template>
  <div
    ref="chipEl"
    class="table-filter-chip relative flex min-h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-line/60 bg-surface pr-0.5 pl-2 text-xs transition-colors hover:border-line hover:bg-hover dark:bg-darker"
  >
    <!-- Label -->
    <span class="table-filter-chip__label max-w-30 truncate font-medium text-ink">
      {{ column?._label }}
    </span>

    <!-- Comparator -->
    <span class="table-filter-chip__comparator whitespace-nowrap text-subtle lowercase">
      {{ $t(`comparator.${filter.comparator.replaceAll('.', '|')}`) }}
    </span>

    <!-- Value -->
    <!-- (an even 20px height, as the inline query builder value, so it sits on whole pixels) -->
    <span class="table-filter-chip__value max-w-60 min-w-5 truncate rounded-md bg-primary/10 px-1.5 py-[2px] text-center leading-4 font-medium text-primary-ink dark:bg-primary/40 dark:text-white">
      {{ formattedValue }}
    </span>

    <!-- Remove btn -->
    <Btn
      size="xs"
      icon="i-lucide:x"
      :aria-label="$t('general.remove')"
      class="table-filter-chip__remove rounded-md text-faint hover:bg-danger/10 hover:text-danger-ink"
      @click.stop="handleRemoveFilter"
    />

    <MenuProxy
      v-if="column"
      ref="menuEl"
      :target="chipEl"
      :reference-target="chipEl"
      :no-arrow="false"
      class="w-70"
      @before-show="handleMenuBeforeShow"
      @before-hide="handleMenuBeforeHide"
      @show="itemEditEl?.focus()"
    >
      <Form
        no-controls
        dense
        :focus-first-input="false"
        :submit-confirmation="false"
        @submit="handleSubmit"
      >
        <TableHeaderColumnFilteringItem
          ref="itemEditEl"
          :column
          :item="filterLocal"
          @remove:item="handleRemoveFilter"
        />
      </Form>
    </MenuProxy>
  </div>
</template>
