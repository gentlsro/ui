<script setup lang="ts" vapor>
// Functions
import { useTableAutoFit } from './composables/useTableAutoFit'

// Utils
const { fitColumns } = useTableAutoFit()
</script>

<template>
  <Btn
    size="sm"
    no-uppercase
    icon="i-lucide:move-horizontal"
    :aria-label="$t('table.fitColumns')"
    p="!x-2"
    class="table-toolbar-btn"
    @click="fitColumns"
  >
    <!-- Label -->
    <div class="items-center hidden @2xl:flex gap-1">
      <span text="xs">
        {{ $t('table.fitColumns') }}
      </span>
    </div>

    <Tooltip
      flex="~ col gap-1"
      p="2"
      :delay="[1500, 0]"
    >
      <div
        text="caption"
        flex="~ gap-1"
      >
        <KeyboardShortcut
          icon="i-hugeicons:mouse-left-click-01"
          with-ctrl
          force-visibility
          shrink-0
        />

        {{ $t('table.justifyColumns') }}
      </div>

      <div
        text="caption"
        flex="~ gap-1"
      >
        <KeyboardShortcut
          icon="i-hugeicons:mouse-left-click-01"
          with-shift
          force-visibility
          shrink-0
        />

        {{ $t('table.stretchColumns') }}
      </div>
    </Tooltip>
  </Btn>
</template>
