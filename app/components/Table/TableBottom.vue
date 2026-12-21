<script setup lang="ts">
// Store
import { useTableStore } from './stores/table.store'

// Store
const {
  isInitialLoad,
  isDataLoading,
  isMetaLoading,
  paginationConfig,
  isServerGrouped,
  rowsLimit,
  rows,
  classes,
} = useTableStore()

const isLimitReached = computed(() => {
  if (!rowsLimit.value) {
    return false
  }

  return rows.value.length >= rowsLimit.value
})
</script>

<template>
  <div
    data-slot="bottom"
    class="table-bottom"
    :class="classes.bottom"
  >
    <!-- Left -->
    <div
      data-slot="bottom-left"
      class="table-bottom__left"
      :class="classes.bottomLeft"
    >
      <slot name="total-rows">
        <TableTotalRows />
      </slot>
    </div>

    <!-- Center -->
    <div
      data-slot="bottom-center"
      class="table-bottom__center"
      :class="classes.bottomCenter"
    >
      <TablePagination v-if="paginationConfig?.enabled && !isServerGrouped" />

      <!-- Limit reached -->
      <LazyTooltip
        v-else-if="isLimitReached"
        placement="top"
        :offset="8"
        :ui="{ content: classes.bottomLimitTooltip }"
      >
        <template #trigger="{ props: triggerProps }">
          <div
            data-slot="bottom-limit"
            class="table-bottom__limit"
            :class="classes.bottomLimit"
            v-bind="triggerProps"
          >
            <div class="i-lucide:info size-3.5 shrink-0" />

            <span>{{ $t('table.limitRowsReached') }}</span>
          </div>
        </template>

        {{ $t('table.limitRowsReachedTooltip') }}
      </LazyTooltip>

      <!-- Loading, covers the pagination so it cannot be used meanwhile -->
      <slot
        v-if="!isInitialLoad && (isDataLoading || isMetaLoading)"
        name="loading"
        :is-data-loading
        :is-meta-loading
      >
        <div
          data-slot="bottom-loading"
          class="table-bottom__loading"
          :class="[classes.bottomLoading, (paginationConfig?.enabled || isLimitReached) && classes.bottomLoadingOverlay]"
        >
          <LoaderInline class="h-5! w-12!" />
        </div>
      </slot>
    </div>

    <!-- Right -->
    <div
      data-slot="bottom-right"
      class="table-bottom__right"
      :class="classes.bottomRight"
    >
      <!-- (grouped on the server, the groups load their own rows: no pages) -->
      <template v-if="paginationConfig?.enabled && !isServerGrouped">
        <span class="hidden @lg:block">
          {{ $t('table.rowsPerPage') }}
        </span>

        <LazySelector
          v-model="paginationConfig.pageSize"
          :options="paginationConfig.options"
          no-search
          no-sort
          size="sm"
          emit-key
          layout="inline"
          :clearable="false"
          :list-props="{ ui: { rowContent: 'items-center justify-center' } }"
          :ui="{ base: 'min-w-16 shrink-0 [--input-border:color-mix(in_oklab,var(--color-line)_60%,transparent)] [--input-border-hover:var(--color-line)] [--input-radius:var(--radius-lg)]' }"
          :no-menu-match-width="true"
        />
      </template>
    </div>
  </div>
</template>
