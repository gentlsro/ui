<script setup lang="ts" vapor>
// Functions
import { useTableAutoFit } from './composables/useTableAutoFit'

// Store
import { useTableStore } from './stores/table.store'

// The class and data attributes belong to the trigger (the popup would put them on its panel)
defineOptions({ inheritAttrs: false })
// Utils
const { fitColumns } = useTableAutoFit()
const { classes } = useTableStore()
</script>

<template>
  <Tooltip
    :ui="{ content: 'flex flex-col gap-1 p-2' }"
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
        v-bind="{ ...$attrs, ...props }"
        @click="fitColumns"
      >
        <!-- Label -->
        <div class="hidden items-center gap-1 @2xl:flex">
          <span class="text-xs">
            {{ $t('table.fitColumns') }}
          </span>
        </div>
      </Btn>
    </template>

    <div class="flex gap-1 text-subtle">
      <KeyboardShortcut
        icon="i-hugeicons:mouse-left-click-01"
        with-ctrl
        force-visibility
        class="shrink-0"
      />

      {{ $t('table.justifyColumns') }}
    </div>

    <div class="flex gap-1 text-subtle">
      <KeyboardShortcut
        icon="i-hugeicons:mouse-left-click-01"
        with-shift
        force-visibility
        class="shrink-0"
      />

      {{ $t('table.stretchColumns') }}
    </div>
  </Tooltip>
</template>
