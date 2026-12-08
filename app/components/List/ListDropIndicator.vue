<script setup lang="ts" vapor>
// Store
import { useListStore } from './stores/list.store'

// Theme
import { listTheme } from './list.theme'

const { dragMeta, ui } = useListStore()

// A List only drops above or below a row: the shared drag meta type also has the Tree's left / right
const theme = computed(() => listTheme({ placement: dragMeta.value.placement === 'above' ? 'above' : 'below' }))
</script>

<template>
  <!-- The `list-drop-indicator*` classes are hooks (tests): they carry no style of their own -->
  <div
    v-if="dragMeta?.targetEl"
    data-slot="drop-indicator"
    class="list-drop-indicator"
    :class="theme.dropIndicator({ class: ui?.dropIndicator })"
    :style="dragMeta?.dropIndicatorCSS"
  >
    <div
      class="list-drop-indicator__icon"
      :class="theme.dropIndicatorIcon({ class: ui?.dropIndicatorIcon })"
    >
      <div
        class="list-drop-indicator__arrow"
        :class="theme.dropIndicatorArrow({ class: ui?.dropIndicatorArrow })"
      />
    </div>
  </div>
</template>
