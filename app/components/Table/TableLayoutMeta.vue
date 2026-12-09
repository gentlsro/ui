<script setup lang="ts" vapor>
type IProps = {
  hasSelect?: boolean
  hasFilters?: boolean
  hasSorting?: boolean
  hasGrouping?: boolean
  isPublic?: boolean
  isDefault?: boolean
}

defineProps<IProps>()
</script>

<template>
  <div class="layout-meta flex w-full items-center gap-[2px] text-[0.625rem] text-primary-ink">
    <!-- Select -->
    <div
      v-if="hasSelect"
      class="i-tabler:columns-2 size-3"
    />

    <!-- Filters -->
    <div
      v-if="hasFilters"
      class="i-ic:round-filter-alt size-3"
    />

    <!-- Sorting -->
    <div
      v-if="hasSorting"
      class="i-basil:sort-outline -ml-[2px] size-3"
    />

    <!-- Grouping -->
    <div
      v-if="hasGrouping"
      class="i-lucide:list-tree size-3"
    />

    <Separator
      v-if="(hasSelect || hasFilters || hasSorting || hasGrouping) && (isPublic || isDefault)"
      vertical
      class="mx-1"
    />

    <!-- Is public -->
    <div
      v-if="isPublic"
      class="i-ic:round-public size-3"
    />

    <!-- Is default -->
    <div
      v-if="isDefault"
      class="i-fluent:book-default-28-filled size-3"
    />
  </div>
</template>
