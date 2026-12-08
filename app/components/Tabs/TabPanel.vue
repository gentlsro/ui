<script setup lang="ts" vapor>
defineOptions({ name: 'TabPanel' })
</script>

<template>
  <div data-slot="panel">
    <slot />
  </div>
</template>
