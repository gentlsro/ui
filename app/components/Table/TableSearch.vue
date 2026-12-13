<script setup lang="ts">
// Types
import type { ITableProps } from './types/table-props.type'

// Store
import { useTableStore } from './stores/table.store'

type IProps = Pick<ITableProps, 'search'>

defineProps<IProps>()

// Store
const { isDataLoading, internalColumns } = useTableStore()

// Layout
const search = defineModel<string>('search')

// The input's component API exposes no root, so resolve it from the menu host
function getSearchInputEl(hostEl?: HTMLElement) {
  return hostEl?.closest('.table-search')
}

const searchableColumnLabels = computed(() => {
  return internalColumns.value.filter(col => col.searchable).map(col => col._label)
})
</script>

<template>
  <SearchInput
    v-model="search"
    class="table-search"
    :ui="{ base: 'w-full max-w-72 [--input-border:color-mix(in_oklab,var(--color-line)_60%,transparent)] [--input-border-hover:var(--color-line)] [--input-radius:var(--radius-lg)]' }"
    size="sm"
    :debounce="500"
    :loading="isDataLoading && !!search"
    :error-takes-space="false"
    :error-visible="false"
  >
    <template #append>
      <!-- Opens right below the whole input, not the small help button -->
      <Menu
        :reference-target="getSearchInputEl"
        placement="bottom-start"
        :offset="4"
        match-width
      >
        <template #trigger="{ props: triggerProps }">
          <Btn
            icon="i-lucide:info"
            :aria-label="$t('table.searchHelp')"
            size="xs"
            class="table-search__help mr-1 rounded-md text-faint hover:text-ink"
            v-bind="triggerProps"
            @click.stop.prevent
            @mousedown.stop.prevent
          />
        </template>

        <div class="table-search-help flex flex-col gap-2 p-1">
          <span class="text-xs font-medium text-subtle">
            {{ $t('table.searchPossibleInColumns') }}
          </span>

          <div class="flex flex-wrap gap-1">
            <span
              v-for="label in searchableColumnLabels"
              :key="label"
              class="table-search-help__column inline-flex h-6 items-center rounded-md bg-hover px-2 text-xs font-medium text-ink"
            >
              {{ label }}
            </span>
          </div>

          <p class="flex gap-1.5 border-t border-line/60 pt-2 text-xs leading-snug text-subtle">
            <span class="i-lucide:info mt-[2px] size-3.5 shrink-0" />
            {{ $t('table.nonSearchableColumnsInfo') }}
          </p>
        </div>
      </Menu>
    </template>
  </SearchInput>
</template>
