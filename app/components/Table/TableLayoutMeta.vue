<script setup lang="ts">
type IProps = {
  hasSelect?: boolean
  hasFilters?: boolean
  hasQuickFilters?: boolean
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
      class="i-lucide:columns-2 size-3"
    />

    <!-- Filters -->
    <div
      v-if="hasFilters"
      class="i-lucide:funnel size-3"
    />

    <div
      v-if="hasQuickFilters"
      class="i-lucide:pin size-3"
    />

    <!-- Sorting -->
    <div
      v-if="hasSorting"
      class="i-lucide:arrow-down-up -ml-[2px] size-3"
    />

    <!-- Grouping -->
    <div
      v-if="hasGrouping"
      class="i-lucide:list-tree size-3"
    />

    <Separator
      v-if="(hasSelect || hasFilters || hasQuickFilters || hasSorting || hasGrouping) && (isPublic || isDefault)"
      vertical
      class="mx-1"
    />

    <!-- Is public -->
    <div
      v-if="isPublic"
      class="i-lucide:globe size-3"
    />

    <!-- Is default -->
    <div
      v-if="isDefault"
      class="i-lucide:book-check size-3"
    />
  </div>
</template>
