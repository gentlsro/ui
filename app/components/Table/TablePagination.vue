<script setup lang="ts">
// Store
import { useTableStore } from './stores/table.store'

// Store
const {
  totalPages,
  currentPage,
  paginationConfig,
} = useTableStore()

const isFirstPage = computed(() => currentPage.value <= 1)

// NOTE: An empty result set has 0 pages, so we must not compare with `===` here
const isLastPage = computed(() => currentPage.value >= totalPages.value)

const pages = computed(() => {
  // Less than 5 pages
  if (totalPages.value <= 5) {
    return Array.from({ length: totalPages.value }, (_, i) => i + 1)
  }

  // We are currently on the first or second page
  // -> [1, 2, 3, ..., pageCount]
  if (isFirstPage.value) {
    return [1, 2, 3, Number.POSITIVE_INFINITY, totalPages.value]
  }

  // We are currently on the last or second to last page
  // -> [1, ..., pageCount - 2, pageCount - 1, pageCount]
  if (isLastPage.value || currentPage.value === totalPages.value - 1) {
    return [
      1,
      Number.POSITIVE_INFINITY,
      totalPages.value - 2,
      totalPages.value - 1,
      totalPages.value,
    ]
  }

  // We are currently on some page in between
  // -> [currentPage - 1, currentPage, currentPage + 1, ..., pageCount]
  return [
    currentPage.value - 1,
    currentPage.value,
    currentPage.value + 1,
    Number.POSITIVE_INFINITY,
    totalPages.value,
  ]
})

// Styles
const elClass = computed(() => [
  'rounded-md font-medium text-muted aria-[current=page]:bg-primary aria-[current=page]:text-on-primary',
  { invisible: !paginationConfig.value?.enabled },
])
</script>

<template>
  <div
    class="table-pagination relative flex items-center gap-[2px] py-1"
  >
    <!-- First page -->
    <Btn
      :disabled="isFirstPage"
      no-press-effect
      size="xm"
      disable-style="flat"
      class="pagination-el"
      :class="elClass"
      icon="i-lucide:chevrons-left"
      :aria-label="$t('table.firstPage')"
      @click="currentPage = 1"
    />

    <!-- Previous page -->
    <Btn
      :disabled="isFirstPage"
      no-press-effect
      size="xm"
      disable-style="flat"
      class="pagination-el"
      :class="elClass"
      icon="i-lucide:chevron-left"
      :aria-label="$t('table.previousPage')"
      @click="currentPage--"
    />

    <!-- Pages -->
    <template
      v-for="(page, idx) in pages"
      :key="idx"
    >
      <Btn
        v-if="page !== Infinity"
        no-press-effect
        size="xm"
        :label="page"
        class="pagination-el"
        :class="elClass"
        :aria-current="page === currentPage ? 'page' : undefined"
        @click="currentPage = page"
      />
      <div
        v-else
        class="pagination-el mt-1 text-xs"
        :class="{ invisible: !paginationConfig?.enabled }"
      >
        ...
      </div>
    </template>

    <!-- Next page -->
    <Btn
      :disabled="isLastPage"
      no-press-effect
      size="xm"
      icon="i-lucide:chevron-right"
      :aria-label="$t('table.nextPage')"
      class="pagination-el"
      :class="elClass"
      @click="currentPage++"
    />

    <!-- Last page -->
    <Btn
      :disabled="isLastPage"
      no-press-effect
      size="xm"
      disable-style="flat"
      class="pagination-el"
      :class="elClass"
      icon="i-lucide:chevrons-right"
      :aria-label="$t('table.lastPage')"
      @click="currentPage = Math.max(totalPages, 1)"
    />
  </div>
</template>
