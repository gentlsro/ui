<script setup lang="ts" vapor generic="T extends IItem = IItem">
// Types
import type { ITreeNode } from '../Tree/types/tree-node.type'

// Functions
// Explicit: Vapor templates do not see Nuxt auto-imports
import { get } from '#layers/utilities/shared/utils/object-path'
import { handleItemBlur } from './functions/handle-item-blur'

// Store
import { useTreeDmsStore } from './stores/tree-dms.store'
import { useTreeStore } from '../Tree/stores/tree.store'

type IProps = {
  node: ITreeNode<T>
}

const props = defineProps<IProps>()

// Store
const treeStore = useTreeStore()
const treeDmsStore = useTreeDmsStore()
const { labelKey, removeNode } = treeStore
const { nodeEditing, isLoadingByNodeId, hasNodeIcon, isCurrentlyAddingItem, classes } = treeDmsStore

// Layout
const inputEl = useTemplateRef('inputEl')
const triggerKey = ref(0)

useHoverTextScroll(inputEl)

const node = defineModel<ITreeNode<T>>('node', { required: true })

function handleBlur() {
  handleItemBlur({
    inputEl: inputEl.value,
    node,
    select,
    getTreeStore: () => treeStore,
    getTreeDmsStore: () => treeDmsStore,
  })
}

function handleKeyPress(ev: KeyboardEvent) {
  // Only an edited name owns Enter and Escape; otherwise Escape still closes
  // the context menu and other floating elements
  if (nodeEditing.value?.id !== node.value.id) {
    return
  }

  if (ev.key === 'Enter') {
    ev.preventDefault()
    ev.stopPropagation()

    inputEl.value?.blur()
  } else if (ev.key === 'Escape') {
    ev.preventDefault()
    ev.stopPropagation()

    if (node.value.ref.__isNew) {
      removeNode(node.value)
      isCurrentlyAddingItem.value = false
    }

    nodeEditing.value = undefined
  }
}

function handleCancel() {
  removeNode(node.value)
  nodeEditing.value = undefined
  isCurrentlyAddingItem.value = false
}

// Focus & blur handling
// Typed text lives in its own DOM text nodes beside the rendered label, so the
// name is re-created from the item whenever editing ends (commit or Escape)
watch(
  () => nodeEditing.value?.id === props.node.id,
  (isEditing, wasEditing) => {
    if (wasEditing && !isEditing) {
      triggerKey.value++
    }
  },
)

whenever(
  () => nodeEditing.value?.id === props.node.id,
  () => {
    inputEl.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })

    nextTick(select)
  },
)

function focus() {
  if (!inputEl.value) {
    return
  }

  inputEl.value?.focus()
}

function select() {
  nextTick(() => {
    if (!inputEl.value?.isConnected) {
      return
    }
    inputEl.value.focus()
    const range = document.createRange()
    range.selectNodeContents(inputEl.value)

    // A new item with a prefilled label (e.g. a path prefix) gets the caret at the end
    if (node.value.ref.__isNew && inputEl.value?.textContent) {
      range.collapse(false)
    }

    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
  })
}

defineExpose({ focus, select })
</script>

<template>
  <div
    data-slot="item"
    data-kind="file"
    class="file"
    :class="classes.item"
    :title="node.ref.name"
  >
    <template v-if="hasNodeIcon.file">
      <LoaderBlock
        v-if="isLoadingByNodeId[node.id]"
        size="h-5 w-5"
      />

      <slot
        v-else
        name="icon"
      >
        <div
          data-slot="icon"
          aria-hidden="true"
          class="i-hugeicons:file-01"
          :class="classes.icon"
        />
      </slot>
    </template>

    <slot
      name="prepend"
      :node
    />

    <span
      :key="triggerKey"
      ref="inputEl"
      data-slot="name"
      class="file__name"
      :contenteditable="nodeEditing?.id === node.id"
      autocomplete="off"
      autocorrect="off"
      autocapitalize="off"
      spellcheck="false"
      tabindex="0"
      :class="[classes.name, { truncate: nodeEditing?.id !== node.id }]"
      :data-editing="nodeEditing?.id === node.id || undefined"
      :role="nodeEditing?.id === node.id ? 'textbox' : undefined"
      :aria-label="nodeEditing?.id === node.id ? $t('file.fileName') : undefined"
      :aria-placeholder="nodeEditing?.id === node.id ? $t('file.fileName') : undefined"
      @blur="handleBlur"
      @keydown="handleKeyPress"
    >
      {{ get(node.ref, labelKey) }}
    </span>

    <!-- Cancel create -->
    <Btn
      v-if="node.ref.__isNew"
      size="auto"
      class="cancel-btn"
      :class="classes.cancelBtn"
      :label="$t('general.cancel')"
      :ui="{ labelClass: ({ defaults }) => `${defaults.base} ${classes.cancelBtnLabel}` }"
      @mousedown.stop.prevent="handleCancel"
    />

    <slot
      name="append"
      :is-new="node.ref.__isNew"
    />
  </div>
</template>
