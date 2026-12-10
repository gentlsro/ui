<script setup lang="ts" vapor>
// Store
import { useTableStore } from './stores/table.store'

const { classes, isInitialLoad, isDataLoading, isMetaLoading } = useTableStore()

// The first load has the big loading overlay; later ones (fetch more, refetch, layout
// switch) only this bar, so the rows stay visible and usable meanwhile
const isLoading = computed(() => !isInitialLoad.value && (isDataLoading.value || isMetaLoading.value))

// Fetches that follow one another (a layout switch loads twice) keep one bar running:
// it finishes only once nothing has loaded for a moment
const isActive = ref(false)
let finishTimer: ReturnType<typeof setTimeout> | undefined

watch(isLoading, loading => {
  clearTimeout(finishTimer)

  if (loading) {
    isActive.value = true
  } else {
    finishTimer = setTimeout(() => (isActive.value = false), 100)
  }
})

onBeforeUnmount(() => clearTimeout(finishTimer))
</script>

<template>
  <div
    data-slot="progress"
    class="table-progress"
    :class="classes.progress"
    :data-state="isActive ? 'loading' : 'idle'"
    aria-hidden="true"
  />
</template>

<style scoped>
/* Like Nuxt's loading indicator: grows towards the end while loading, then fills up and fades out.
   Only `scale` and `opacity` change, so the bar never lays anything out again */
.table-progress {
  transform-origin: left;
  opacity: 0;
  transition: opacity 0.3s ease 0.15s;

  &[data-state='loading'] {
    opacity: 1;
    transition: opacity 0.1s ease;
    animation: table-progress 10s linear forwards;
  }

  @media (prefers-reduced-motion: reduce) {
    &[data-state='loading'] {
      animation: none;
    }
  }
}

/* Quick at first, then slower and slower: it never fills up on its own */
@keyframes table-progress {
  0% {
    scale: 0 1;
    animation-timing-function: ease-out;
  }

  4% {
    scale: 0.35 1;
    animation-timing-function: ease-out;
  }

  20% {
    scale: 0.7 1;
    animation-timing-function: ease-out;
  }

  100% {
    scale: 0.95 1;
  }
}
</style>
