<script setup lang="ts" vapor>
// Functions
import { useTableAutoFit } from './composables/useTableAutoFit'

// Store
import { useTableStore } from './stores/table.store'

// Utils
const { fitColumns } = useTableAutoFit()
const { classes } = useTableStore()
</script>

<template>
  <Tooltip
    flex="~ col gap-1"
    p="2"
    :delay="[1500, 0]"
  >
    <template #trigger="{ props }">
      <Btn
        size="sm"
        no-uppercase
        icon="i-lucide:move-horizontal"
        :aria-label="$t('table.fitColumns')"
        class="table-toolbar-btn px-2!"
        :class="[classes.toolbarBtn]"
        v-bind="props"
        @click="fitColumns"
      >
        <!-- Label -->
        <div class="items-center hidden @2xl:flex gap-1">
          <span text="xs">
            {{ $t('table.fitColumns') }}
          </span>
        </div>
      </Btn>
    </template>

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
</template>
