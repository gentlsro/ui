<script setup lang="ts">
// Store
import { useMenuStore } from './store/menu.store'

// Store
const { arrowEl } = useMenuStore()
</script>

<template>
  <div
    ref="arrowEl"
    data-slot="arrow"
  />
</template>
