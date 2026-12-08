<script setup lang="ts" vapor generic="T extends IItem = IItem">
// Types
import type { ITreeNode } from './types/tree-node.type'
import type { ITreeProps } from './types/tree-props.type'

// Store
import { useTreeStore } from './stores/tree.store'

// Functions
import { selectNode } from './functions/select-node'
import { isNodeSelected } from './functions/is-node-selected'

type IProps = Pick<ITreeProps<T>, 'ui'> & {
  node: ITreeNode<T>
}

const props = defineProps<IProps>()

// Layout
const store = useTreeStore()
const { selection, selectionConfig, idKey } = store

const isSelected = computed(() => {
  return isNodeSelected({
    node: props.node,
    selection: selection.value,
    idKey: idKey.value,
    selectionConfig: selectionConfig.value,
  })
})

function handleSelect() {
  selectNode({ node: props.node, getStore: () => store })
}
</script>

<template>
  <Checkbox
    v-bind="selectionConfig?.checkboxProps"
    :model-value="isSelected"
    @update:model-value="handleSelect"
  />
</template>
