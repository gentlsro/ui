<script setup lang="ts" vapor generic="T extends IItem = IItem">
// Types
import type { ITreeNode } from './types/tree-node.type'

// Store
import { useTreeStore } from './stores/tree.store'

// Theme
import { treeTheme } from './tree.theme'

const { treeEl, dragMeta, nodeMetaById, childrenKey, classes, ui } = useTreeStore<T>()

// The icon turns with the placement, so it is the one part resolved per drag
const iconClass = computed(() => {
  return treeTheme({ placement: dragMeta.value?.placement }).dropIndicatorIcon({ class: ui.value?.dropIndicatorIcon })
})

function getCss(node: Pick<ITreeNode<T>, 'id'>) {
  const path = nodeMetaById.value[node.id]?.path

  if (!path) {
    return
  }

  const childrenPath = `${path}.${childrenKey.value}`

  const treeElDom = treeEl.value
  const els = treeElDom?.querySelectorAll<HTMLElement>(`[data-path="${path}"], [data-path^="${childrenPath}"]`)

  if (!els?.length) {
    return
  }

  const firstEl = els[0]!
  const firstElTranslateY = +getComputedStyle(firstEl).getPropertyValue('--translateY')

  const lastEl = els[els.length - 1]!
  const lastElTranslateY = +getComputedStyle(lastEl).getPropertyValue('--translateY')
  const lastElHeight = +getComputedStyle(lastEl).getPropertyValue('--rowHeight')

  return {
    '--translateY': firstElTranslateY,
    '--height': (lastElTranslateY + lastElHeight) - firstElTranslateY,
    '--left': firstEl.offsetLeft,
  }
}

const isDropIndicator = computed(() => {
  return dragMeta.value?.targetEl
    && dragMeta.value?.dropAllowed
})

const parentDropIndicatorCss = computed(() => {
  if (!dragMeta.value?.dropAllowed || !dragMeta.value?.targetParent) {
    return
  }

  const parentCss = getCss(dragMeta.value?.targetParent)

  if (parentCss) {
    return parentCss
  }

  const treeElDom = treeEl.value
  const visibleNodeEls = treeElDom?.querySelectorAll<HTMLElement>('[data-slot="virtual-scroller"] > [data-slot="content"] > [data-slot="row"]')
  const lastVisibleEl = visibleNodeEls?.[visibleNodeEls.length - 1]
  if (!lastVisibleEl) {
    return
  }

  const lastVisibleElTranslateY = +getComputedStyle(lastVisibleEl).getPropertyValue('--translateY')
  const lastVisibleElHeight = +getComputedStyle(lastVisibleEl).getPropertyValue('--rowHeight')

  return {
    '--translateY': 0,
    '--height': lastVisibleElTranslateY + lastVisibleElHeight,
    '--left': lastVisibleEl?.offsetLeft ?? 0,
  }
})
</script>

<template>
  <div
    v-if="isDropIndicator"
    data-slot="drop-indicator"
    class="tree-drop-indicator"
    :class="classes.dropIndicator"
    :style="dragMeta?.dropIndicatorCSS"
  >
    <div
      data-slot="drop-indicator-icon"
      :class="iconClass"
    >
      <div :class="classes.dropIndicatorArrow" />
    </div>
  </div>

  <div
    v-else-if="parentDropIndicatorCss"
    data-slot="drop-parent"
    class="tree-drop-indicator__parent"
    :class="classes.dropParent"
    :style="parentDropIndicatorCss"
  />
</template>
