<script setup lang="ts">
// Store
import { useListStore } from './stores/list.store'

const { classes, listItems, loadErrorKind, retryLoad } = useListStore()

// Below the rows already loaded (a failed next page, refresh or remote search), else in place of the rows
const isInline = computed(() => listItems.value.length > 0)
</script>

<template>
  <div
    data-slot="load-error"
    :data-inline="isInline || undefined"
    class="list-load-error"
    :class="classes.loadError"
  >
    <span role="alert">
      {{ loadErrorKind === 'more' ? $t('list.loadMoreError') : $t('list.loadError') }}
    </span>

    <Btn
      size="xs"
      outlined
      no-uppercase
      :label="$t('list.retry')"
      @click="retryLoad()"
    />
  </div>
</template>
