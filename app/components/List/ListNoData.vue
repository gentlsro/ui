<script setup lang="ts" vapor>
import { getElementSize } from '#layers/utilities/app/functions/get-element-size'

// Store
import { useListStore } from './stores/list.store'

const emits = defineEmits<{
  (e: 'change:contentSize', payload: { height: number, width: number }): void
}>()

// Store
const { classes, search, isLoading, listItems, searchConfig } = useListStore()

// Layout
const element = useTemplateRef<HTMLDivElement>('element')
const { height, width } = useElementSize(element)

const shouldShowSearchMinChars = computed(() => {
  return searchConfig?.value?.enabled
    && (search.value?.length ?? 0) < (searchConfig.value?.minChars ?? 0)
    && !isLoading.value
    && !listItems.value.length
})

watch([height, width], () => {
  const el = element.value

  if (!el) {
    return
  }

  const { total } = getElementSize(el)

  emits('change:contentSize', {
    height: total.height,
    width: total.width,
  })
})
</script>

<template>
  <div
    v-if="shouldShowSearchMinChars"
    ref="element"
    data-slot="no-data"
    class="list-no-data"
    :class="classes.noData"
  >
    {{ $t('general.atLeastCharactersToSearch', { count: searchConfig?.minChars ?? 0 }) }}
  </div>

  <div
    v-else-if="!isLoading && !listItems?.length"
    ref="element"
    data-slot="no-data"
    class="list-no-data"
    :class="classes.noData"
  >
    {{ $t('general.noData') }}
  </div>
</template>
