<script setup lang="ts" vapor>
const props = withDefaults(defineProps<{ name: string, size?: number }>(), { size: 28 })

const sizeStyle = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
}))
</script>

<template>
  <IconRenderer
    :name
    :style="sizeStyle"
  />
</template>
