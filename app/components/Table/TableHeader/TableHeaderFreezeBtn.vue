<script setup lang="ts" vapor>
// Models
import type { TableColumn } from '../models/table-column.model'

// Store
import { useTableStore } from '../stores/table.store'

type IProps = {
  column: TableColumn
}

const props = defineProps<IProps>()

// Store
const { internalColumns } = useTableStore()

// Layout
const btnProps = computed(() => {
  return props.column.frozen
    ? { icon: 'i-lucide:lock' }
    : { icon: 'i-lucide:lock-open' }
})

// An icon-only toggle: a static name, with the state in aria-pressed
const a11yAttrs = computed(() => ({
  'aria-label': $t('table.freezeColumn', { column: props.column._label }),
  'aria-pressed': String(!!props.column.frozen),
}))

// Shown on the header cell's hover, and always while the column is frozen; a numeric column's opens to the right
const freezeBtnClass = [
  'absolute! right-[calc(100%+2px)] hidden! rounded-md bg-surface text-subtle hover:bg-hover hover:text-ink',
  'group-hover/th:flex! group-data-[numeric]/th:right-auto group-data-[numeric]/th:left-[calc(100%+2px)]',
  'aria-pressed:flex! aria-pressed:bg-primary/10 aria-pressed:text-primary-ink dark:bg-darker dark:aria-pressed:bg-primary/45',
]

function handleFreezeColumn() {
  props.column.freeze(internalColumns.value)
}
</script>

<template>
  <Btn
    v-bind="{ ...a11yAttrs, ...btnProps }"
    class="column-lock"
    :class="freezeBtnClass"
    size="xs"
    no-dim
    @click="handleFreezeColumn"
  />
</template>
