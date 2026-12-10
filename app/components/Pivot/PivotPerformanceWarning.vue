<script setup lang="ts" vapor>
// Store
import { usePivotStore } from './stores/pivot.store'

const {
  performanceWarning,
  continueTransform,
  returnToConfiguration,
} = usePivotStore()

const { formatNumber } = useNumber()

const warningDetails = computed(() => {
  const estimate = performanceWarning.value

  if (!estimate) {
    return ''
  }

  return $t('pivot.performanceWarningDetails', {
    sourceRows: formatNumber(estimate.sourceRowCount),
    rows: formatNumber(estimate.projectedRowCount),
    columns: formatNumber(estimate.valueColumnCount),
    cells: formatNumber(estimate.logicalCellCount),
  })
})
</script>

<template>
  <div
    v-if="performanceWarning"
    data-slot="performance-warning"
    class="pivot-performance-warning absolute inset-0 z-20 flex items-center justify-center bg-white/70 p-4 backdrop-blur-sm dark:bg-black/70"
  >
    <Banner
      variant="warning"
      outlined
      :ui="{
        containerClass: ({ defaults }) => `${defaults.all} max-w-120 shadow-lg`,
      }"
    >
      <div class="flex flex-col gap-3">
        <!-- Announced when it appears; the focus stays where it was -->
        <div
          role="alert"
          class="flex flex-col gap-1"
        >
          <strong>{{ $t('pivot.performanceWarning') }}</strong>
          <span>{{ warningDetails }}</span>
        </div>

        <div class="flex justify-end gap-2">
          <Btn
            size="xm"
            class="text-ca"
            no-uppercase
            :label="$t('pivot.returnToConfiguration')"
            @click.stop="returnToConfiguration"
          />

          <Btn
            size="xm"
            class="text-primary"
            no-uppercase
            :label="$t('pivot.runAnyway')"
            @click.stop="continueTransform"
          />
        </div>
      </div>
    </Banner>
  </div>
</template>
