<script setup lang="ts">
import { prepareUIConfig } from '../app/config/prepare-ui-config'

const props = withDefaults(defineProps<{
  itemLabel?: string | ((row: { name: string }) => string)
  onSelectItem?: () => string
  delay?: [number, number]
}>(), {
  ...prepareUIConfig({
    list: {
      props: {
        itemLabel: (row: { name: string }) => row.name,
        onSelectItem: () => 'selected',
        delay: [250, 0] as [number, number],
      },
    },
  }).list.props,
})
</script>

<template>
  <span>{{ typeof props.itemLabel === 'function' ? props.itemLabel({ name: 'Alpha' }) : props.itemLabel }} {{ props.onSelectItem() }}</span>
</template>
