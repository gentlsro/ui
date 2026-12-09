<script setup lang="ts" vapor>
// Store
import { useTableStore } from './stores/table.store'

const { classes, hasTableRoles, cellRole, gridColCount } = useTableStore()
</script>

<template>
  <div
    data-slot="empty"
    class="table-empty"
    :class="classes.empty"
    :role="hasTableRoles ? 'row' : undefined"
  >
    <div
      data-slot="empty-icon"
      aria-hidden="true"
      :class="classes.emptyIcon"
    >
      <div class="i-lucide:inbox size-5" />
    </div>

    <span
      data-slot="empty-label"
      :class="classes.emptyLabel"
      :role="hasTableRoles ? cellRole : undefined"
      :aria-colspan="hasTableRoles ? gridColCount : undefined"
    >
      {{ $t('general.noData') }}
    </span>
  </div>
</template>
