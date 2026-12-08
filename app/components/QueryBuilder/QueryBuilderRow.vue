<script setup lang="ts" vapor>
// Types
import type { IQueryBuilderGroup } from './types/query-builder-group-props.type'
import type { IQueryBuilderRowProps } from './types/query-builder-row-props.type'

// Store
import { useQueryBuilderStore } from './query-builder.store'

// Functions
import { attachPointerDrag } from '../../functions/pointer-drag'

defineOptions({ inheritAttrs: false })

const props = defineProps<IQueryBuilderRowProps>()

// Store
const { items, draggedItem } = useQueryBuilderStore()

// Layout
const draggableEl = useTemplateRef<{ element?: HTMLElement }>('draggableEl')

// D'n'D
const draggableElement = computed(
  () => draggableEl.value?.element,
)

// The row's exposed root is replaced when its item/group branch changes.
watch(draggableElement, (element, _, onCleanup) => {
  if (!element) {
    return
  }

  const { release } = attachPointerDrag(element, {
    // Only the move handle of this row (not of a nested one) starts a drag
    accepts: event => event.target instanceof Element
      && event.target.closest('.qb-row') === element
      && !!event.target.closest('.query-builder-move-handler'),
    // A lifted card without the tree lines, see the unscoped style below
    decorate: copy => copy.classList.add('is-ghost'),
    onStart: point => {
      draggedItem.value = { row: props.item, pos: { ...point } }
    },
    onMove: point => {
      // A fresh object each time, so the rows' target watchers run after a scroll too
      if (draggedItem.value) {
        draggedItem.value.pos = { ...point }
      }
    },
    onEnd: (canceled, point) => {
      if (!canceled && draggedItem.value) {
        draggedItem.value.pos = { ...point }
      }

      finishDrag(!canceled)
    },
  })

  onCleanup(() => release())
}, { immediate: true, flush: 'post' })

// A canceled drag commits no pending drop.
function finishDrag(commit: boolean) {
  // Handle the drag result
  if (commit && draggedItem.value) {
    const { newPath, dropDirection, newPathIsGroup } = draggedItem.value

    if (newPath && dropDirection) {
      const movedItem = draggedItem.value.row
      const currentParentPath = movedItem.path.split('.').slice(0, -2).join('.')
      const currentParent = props.parent ?? get(toValue(items), currentParentPath) as IQueryBuilderGroup
      const currentIndex = currentParent.children.findIndex(child => child.id === movedItem.id)

      const parentPath = newPathIsGroup
        ? newPath
        : newPath.split('.').slice(0, -2).join('.')
      const parent = get(toValue(items), parentPath) as IQueryBuilderGroup
      let insertionIndex = newPathIsGroup
        ? dropDirection === 'below' ? parent.children.length : 0
        : Number(newPath.split('.').at(-1)) + (dropDirection === 'below' ? 1 : 0)

      // Removing an earlier sibling shifts the insertion slot by one.
      if (parent === currentParent && currentIndex < insertionIndex) {
        insertionIndex--
      }
      const [extracted] = currentParent.children.splice(currentIndex, 1)
      parent.children.splice(insertionIndex, 0, extracted!)

      // We update the paths for the structure
      updatePaths()
    }
  }

  draggedItem.value = undefined
}

/**
 * Update paths of the items structure, when no `parent` is provided, it updates
 * the paths of the whole structure
 */
function updatePaths(parent?: IQueryBuilderGroup) {
  const _parent = parent ?? (toValue(items)[0] as IQueryBuilderGroup)

  _parent.children.forEach((child, idx) => {
    child.path = `${_parent.path}.children.${idx}`

    if ('isGroup' in child) {
      updatePaths(child)
    }
  })
}
</script>

<template>
  <QueryBuilderGroup
    v-if="'isGroup' in item"
    ref="draggableEl"
    :item
    :level
    :parent
    :is-last-child
    :no-add
    :no-condition-change
    :editable
    :remove-fnc
    v-bind="$attrs"
    @delete:row="updatePaths()"
  />

  <QueryBuilderItem
    v-else
    ref="draggableEl"
    :item
    :level
    :parent
    :is-last-child
    :no-add
    :editable
    :remove-fnc
    :modify-fnc
    v-bind="$attrs"
    @delete:row="updatePaths()"
  />
</template>

<style lang="scss">
// The floating copy while dragging: a lifted card without the tree lines
.qb-row.is-ghost[data-drag-preview] {
  @apply opacity-90 shadow-lg bg-white dark:bg-darker;

  &::before,
  &::after {
    display: none;
  }
}
</style>
