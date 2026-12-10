<script setup lang="ts" vapor>
// Layout
const model = defineModel<number>()
</script>

<template>
  <input
    v-model.number="model"
    type="range"
  >
</template>
