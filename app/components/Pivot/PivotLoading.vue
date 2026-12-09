<script setup lang="ts" vapor>
// Store
import { usePivotStore } from './stores/pivot.store'

type IProps = { initial?: boolean }

defineProps<IProps>()

const { isLoading, classes } = usePivotStore()

const isMounted = ref(false)

onMounted(() => isMounted.value = true)
</script>

<template>
  <div
    v-if="initial || (isMounted && isLoading)"
    data-slot="loading"
    class="pivot-loading"
    :class="classes.loading"
    :data-initial="initial || undefined"
    role="status"
    aria-busy="true"
  >
    <LoaderBlock :size="initial ? 'xl' : 'md'" />
    <span class="sr-only">{{ $t('pivot.loading') }}</span>
  </div>
</template>
