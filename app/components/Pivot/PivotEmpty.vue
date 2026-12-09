<script setup lang="ts" vapor>
// Store
import { usePivotStore } from './stores/pivot.store'

const { classes } = usePivotStore()
</script>

<template>
  <div
    data-slot="empty"
    class="pivot-empty"
    :class="classes.empty"
  >
    <Banner
      class="mx-2"
      no-transition
    >
      <span class="text-sm tracking-wide text-ca">
        {{ $t('general.noData') }}
      </span>
    </Banner>
  </div>
</template>
