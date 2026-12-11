<script setup lang="ts">
// Renders its slot in its own render, after the panels before it. The Tab declarations register while their panels
// render, so the navigation's props are read only once they all exist, on the server as well as while hydrating.
defineOptions({ inheritAttrs: false })
</script>

<template>
  <slot />
</template>
