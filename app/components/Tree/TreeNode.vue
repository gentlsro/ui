<script setup lang="ts" vapor generic="T extends IItem = IItem">
// Types
import type { ITreeNode } from './types/tree-node.type'
import type { ITreeNodeProps } from './types/tree-node-props.type'
import type { FloatingTarget } from '../../composables/useFloatingUIUtils'

// Composables
import { useTreeNode } from './composables/useTreeNode'

// Store
import { useTreeStore } from './stores/tree.store'

// Functions
import { selectNode } from './functions/select-node'

defineOptions({ inheritAttrs: false })
const props = defineProps<ITreeNodeProps<T>>()
// Utils
const { createDraggable, scrollerEl, classes, nodeClass: nodeClassFnc, nodeStyle: nodeStyleFnc, getNodeElId } = useTreeStore<T>()
const { getElement } = useFloatingUIUtils()

const {
  emits,
  usesFlatSearchView,
  treeNodeStyle,
  treeNodeAttrs,
  nodePath,
  hasMultiSelect,
  nodeMeta,
  nodeHovered,
  isDndEnabled,
  getStore,
} = useTreeNode(props)

// Layout
const treeNodeEl = useTemplateRef<FloatingTarget>('treeNodeEl')
const node = toRef(props, 'node') as Ref<ITreeNode<T>>
const isPreventClick = refAutoReset(false, 100)

function handleClick(ev: MouseEvent) {
  if (isPreventClick.value) {
    return
  }

  emits.value.nodeClick({ node: node.value, ev })

  const isRightClick = ev.button === 2
  if (hasMultiSelect.value || isRightClick) {
    return
  }

  selectNode({ node: node.value, ev, getStore })
}

function handleMouseEnter() {
  nodeHovered.value = node.value
}

function handleMouseLeave() {
  nodeHovered.value = undefined
}

// Styles - the node's own class and style from the `nodeClass` / `nodeStyle` props
const nodeClass = computed(() => nodeClassFnc.value?.({ node: node.value, index: props.index }))
const nodeStyle = computed(() => nodeStyleFnc.value?.({ node: node.value, index: props.index }))

// Node roots are stable for their mounted lifetime; custom Vapor nodes expose element.
let unmounting = false
let releaseDrag: ReturnType<typeof createDraggable>

const isDraggable = computed(() => {
  const canBeDragged = getStore().dndConfig.value?.canBeDragged

  return isDndEnabled.value
    && (canBeDragged?.({ node: node.value, nodeMeta: nodeMeta.value }) ?? true)
})

async function mountDraggable() {
  await nextTick()
  if (unmounting || releaseDrag || !isDraggable.value) {
    return
  }

  const element = getElement({ elRef: treeNodeEl.value })
  if (!(element instanceof HTMLElement)) {
    return
  }

  releaseDrag = createDraggable({
    el: element,
    item: node.value,
    getItem: () => node.value,
    onEnd: () => {
      if (!unmounting) {
        isPreventClick.value = true
      }
    },
  })
}

function destroyDraggable(preserveActive = false) {
  releaseDrag?.(preserveActive)
  releaseDrag = undefined
}

onMounted(mountDraggable)

// A long press opens the node's context menu on touch, as a right click does (iOS fires no `contextmenu`)
let unbindTouchContextMenu: (() => void) | undefined

onMounted(() => {
  const element = getElement({ elRef: treeNodeEl.value })

  if (element instanceof HTMLElement) {
    unbindTouchContextMenu = bindTouchContextMenu(element)
  }
})
watch(isDraggable, value => {
  if (value) {
    void mountDraggable()
  } else {
    destroyDraggable()
  }
})

onBeforeUnmount(() => {
  unmounting = true
  unbindTouchContextMenu?.()
  destroyDraggable(!!scrollerEl.value?.element?.hasAttribute('data-virtual'))
})
</script>

<template>
  <Component
    :is="nodeEl ?? 'div'"
    :id="getNodeElId(index)"
    ref="treeNodeEl"
    data-slot="node"
    class="tree-node"
    v-bind="{ ...$attrs, ...treeNodeAttrs }"
    :data-id="node.id"
    :data-path="nodeMeta?.path"
    :data-draggable="isDraggable || undefined"
    :class="[classes.node, nodeClass]"
    :style="[treeNodeStyle, nodeStyle]"
    @click="handleClick"
    @contextmenu="handleClick"
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
  >
    <!-- Collapse -->
    <TreeCollapseBtn
      v-if="!usesFlatSearchView"
      :node
    />

    <!-- Multi-select -->
    <TreeSelectCheckbox
      v-if="hasMultiSelect"
      :node
    />

    <!-- Content -->
    <div
      data-slot="node-content"
      class="tree-node__content"
      :class="classes.nodeContent"
    >
      <slot name="content">
        <span
          data-slot="label"
          class="tree-node__content-label"
          :class="classes.label"
        >
          {{ node.label ?? node.id }}
        </span>

        <span
          v-if="nodePath && usesFlatSearchView"
          data-slot="path"
          class="tree-node__content-path"
          :class="classes.path"
        >
          {{ nodePath }}
        </span>
      </slot>
    </div>
  </Component>

  <!-- Connectors -->
  <template v-if="!usesFlatSearchView && connectors">
    <div
      v-for="idx in Math.max(0, nodeMeta?.level ?? 0)"
      :key="idx"
      data-slot="connector"
      aria-hidden="true"
      class="tree-node__connector"
      :class="classes.connector"
      :style="{ '--level': idx, '--treePadding': treeNodeStyle['--treePadding'] }"
    />
  </template>
</template>
