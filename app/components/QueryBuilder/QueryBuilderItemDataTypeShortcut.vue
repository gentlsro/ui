<script setup lang="ts" vapor>
import type { ExtendedDataType } from '$dataType'

// Functions
import { getInputByDataType } from '../Inputs/DynamicInput/constants/input-by-datatype'

// Theme
import { queryBuilderTheme } from './query-builder.theme'

type IProps = {
  dataType: ExtendedDataType
  custom?: boolean
}

const props = defineProps<IProps>()

// (also used outside a builder, so the theme's own class)
const iconClass = queryBuilderTheme().dataTypeIcon()

const component = computed(() => getInputByDataType(props.dataType))

const shortcutIcon = computed(() => {
  if (props.custom) {
    return 'i-carbon:area-custom'
  }

  return component.value?.icon
})
</script>

<template>
  <div
    v-if="shortcutIcon"
    data-slot="data-type-icon"
    class="data-type-icon"
    :class="[iconClass, shortcutIcon]"
  />
</template>
