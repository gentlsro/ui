<script setup lang="ts" vapor>
// Store
import { useTableStore } from './stores/table.store'

const { classes } = useTableStore()
</script>

<template>
  <div
    data-slot="empty"
    class="table-empty"
    :class="classes.empty"
  >
    <div
      data-slot="empty-icon"
      :class="classes.emptyIcon"
    >
      <div class="i-lucide:inbox size-5" />
    </div>

    <span
      data-slot="empty-label"
      :class="classes.emptyLabel"
    >
      {{ $t('general.noData') }}
    </span>
  </div>
</template>
