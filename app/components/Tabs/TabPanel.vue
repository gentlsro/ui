<script setup lang="ts">
defineOptions({ name: 'TabPanel' })
</script>

<template>
  <div data-slot="panel">
    <slot />
  </div>
</template>
