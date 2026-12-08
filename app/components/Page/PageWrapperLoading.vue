<script setup lang="ts" vapor>
// Theme
import { cn } from '../../theme/tv'
import { pageWrapperTheme } from './page-wrapper.theme'

defineOptions({ inheritAttrs: false })

// A passed class merges over the default (the `PageWrapper` passes its `ui.loading`)
const attrs = useAttrs()
const loadingClass = computed(() => cn(pageWrapperTheme().loading(), attrs.class as string | undefined))
</script>

<template>
  <div
    v-bind="attrs"
    data-slot="loading"
    :class="loadingClass"
  >
    <Loader />
  </div>
</template>
