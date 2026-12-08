<script setup lang="ts" vapor>
// Types
import type { IUIState } from '../../types/ui-state.type'

type IProps = {
  modelValue?: boolean
}

defineProps<IProps>()

// Layout
const model = defineModel<boolean>({ default: false })

// Store
const { uiState } = storeToRefs(useUIStore())

function setFitColumns(mode: NonNullable<IUIState['table']>['fit'], unset?: boolean) {
  set(uiState.value, 'table.fit', unset ? null : mode)
}

// Styles
const hintClass = 'rounded-custom p-2 text-xs text-subtle'
</script>

<template>
  <Dialog
    v-model="model"
    manual
    :title="$t('table.options')"
    :ui="{ base: 'h-auto w-200', content: 'gap-1' }"
  >
    <!-- Auto-save table layout -->
    <Toggle
      v-model="uiState.table.autoSaveSchema"
      :label="$t('table.autoSaveLayout')"
    />

    <span :class="hintClass">
      {{ $t('table.autoSaveLayoutExplain') }}
    </span>

    <Separator :ui="{ base: 'my-2' }" />

    <!-- Auto-fit columns -->
    <Checkbox
      :model-value="uiState.table?.fit === 'fit'"
      :label="$t('table.autoFitColumns')"
      @update:model-value="setFitColumns('fit', uiState.table?.fit === 'fit')"
    />

    <span :class="hintClass">
      {{ $t('table.autoFitColumnsExplain') }}
    </span>

    <Separator :ui="{ base: 'my-2' }" />

    <!-- Auto-fit columns with header -->
    <Checkbox
      :model-value="uiState.table?.fit === 'fit-with-header'"
      :label="$t('table.autoFitColumnsWithHeader')"
      @update:model-value="setFitColumns('fit-with-header', uiState.table?.fit === 'fit-with-header')"
    />

    <span :class="hintClass">
      {{ $t('table.autoFitColumnsWithHeaderExplain') }}
    </span>

    <Separator :ui="{ base: 'my-2' }" />

    <!-- Auto-justify columns -->
    <Checkbox
      :model-value="uiState.table?.fit === 'justify'"
      :label="$t('table.autoJustifyColumns')"
      @update:model-value="setFitColumns('justify', uiState.table?.fit === 'justify')"
    />

    <span :class="hintClass">
      {{ $t('table.autoJustifyColumnsExplain') }}
    </span>

    <span
      class="-mt-4"
      :class="[hintClass]"
    >
      {{ $t('table.autoJustifyColumnsExplain2') }}
    </span>

    <Separator :ui="{ base: 'my-2' }" />

    <!-- Auto-stretch columns -->
    <Checkbox
      :model-value="uiState.table?.fit === 'stretch'"
      :label="$t('table.autoStretchColumns')"
      @update:model-value="setFitColumns('stretch', uiState.table?.fit === 'stretch')"
    />

    <span :class="hintClass">
      {{ $t('table.autoStretchColumnsExplain') }}
    </span>
  </Dialog>
</template>
