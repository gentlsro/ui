<script setup lang="ts" vapor generic="T extends IItem = IItem">
// Types
import type { ITreeNode } from './types/tree-node.type'
import type { ITreeEmits } from './types/tree-emits.type'
import type { ITreeProps } from './types/tree-props.type'

// Composables
import { useTreeKeyboard } from './composables/useTreeKeyboard'

// Functions
import { treeGetExposed } from './functions/tree-get-exposed'
import { onVaporServerPrefetch } from '../../functions/on-vapor-server-prefetch'

// Store
import { useTreeStore } from './stores/tree.store'

// Constants
import { TREE_INJECTION_KEY } from './constants/tree-injection-key.constant'
import { TREE_DEFAULT_PROPS } from './constants/tree-default-props.constant'

const props = withDefaults(
  defineProps<ITreeProps<T>>(),
  { ...getComponentProps('tree') },
)

const emits = defineEmits<ITreeEmits<T>>()

// Init
provideLocal(TREE_INJECTION_KEY, generateUUID())

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('tree', props) as ITreeProps<T>
})

// Store
const {
  init,
  isInitializing,
  searchError,
  nodeFocused: storeNodeFocused,
  nodeHovered: storeNodeHovered,
  emits: storeEmits,
  treeEl,
  scrollerEl,
  search,
  nodesVisible,
  dndConfig,
  loadChildrenConfig,
  collapseConfig,
  selectionConfig,
  searchConfig,
  actionsConfig,
  sortingConfig,
  ui,
} = useTreeStore({ treeProps: props })

const nodeFocused = defineModel<ITreeNode<T> | undefined>('nodeFocused')
const nodeHovered = defineModel<ITreeNode<T> | undefined>('nodeHovered')

// Syncing merged props with store
syncRef(nodeFocused, storeNodeFocused, { direction: 'both' })
syncRef(nodeHovered, storeNodeHovered, { direction: 'both' })
// One-way syncs use `syncRefs`: `syncRef` reads and writes its pause state in
// the callback, which re-triggers a parent's render when it passes inline
// config objects (a new object on every render => endless re-render)
syncRefs(toRef(() => mergedProps.value.ui), ui)
syncRefs(toRef(() => mergedProps.value.searchConfig), searchConfig)
syncRefs(toRef(() => mergedProps.value.actionsConfig), actionsConfig)
syncRefs(toRef(() => mergedProps.value.dndConfig), dndConfig)
syncRefs(toRef(() => mergedProps.value.loadChildrenConfig), loadChildrenConfig)
syncRefs(toRef(() => mergedProps.value.collapseConfig), collapseConfig)
syncRefs(toRef(() => mergedProps.value.selectionConfig), selectionConfig)
syncRefs(toRef(() => mergedProps.value.sortingConfig), sortingConfig)

// Init keyboard navigation
if (!props.noKeyboard) {
  useTreeKeyboard()
}

// Emits
storeEmits.value = {
  nodeClick: payload => emits('click:node', payload),
  nodeFocus: payload => emits('focus:node', payload),
  nodeBlur: payload => emits('blur:node', payload),
  nodeSelect: payload => emits('select:node', payload),
  nodeUnselect: payload => emits('unselect:node', payload),
  nodeHover: payload => emits('hover:node', payload),
}

defineExpose(treeGetExposed())
watch(searchError, error => {
  if (error !== undefined) {
    emits('error:search', error)
  }
})

// Init
// Keep setup synchronous for consumers without Suspense. Built-in operations
// finish immediately; async custom searches retain a deterministic pending view.
const initialization = init()
onVaporServerPrefetch(() => initialization)
onMounted(() => initialization)

// Styles - Container
const containerClass = computed(() => {
  return mergedProps.value.ui?.containerClass?.({
    defaults: TREE_DEFAULT_PROPS.ui.containerClass(),
  })
})

const containerStyle = computed(() => {
  return mergedProps.value.ui?.containerStyle?.()
})

// Styles - Content
const contentClass = computed(() => {
  return mergedProps.value.ui?.contentClass?.({
    defaults: TREE_DEFAULT_PROPS.ui.contentClass(),
  })
})

const contentStyle = computed(() => {
  return mergedProps.value.ui?.contentStyle?.()
})
</script>

<template>
  <div
    ref="treeEl"
    class="tree"
    :class="containerClass"
    :style="containerStyle"
  >
    <slot
      v-if="searchConfig?.enabled"
      name="search"
      :ui="mergedProps.ui"
      :search-config="mergedProps.searchConfig"
      :actions-config="mergedProps.actionsConfig"
    >
      <TreeSearch
        v-model:search="search"
        :search-config="mergedProps.searchConfig"
        :actions-config="mergedProps.actionsConfig"
        :ui="mergedProps.ui"
      >
        <template #actions>
          <slot name="actions" />
        </template>
      </TreeSearch>
    </slot>

    <VirtualScroller
      v-if="!loading && !isInitializing"
      ref="scrollerEl"
      v-bind="mergedProps.scrollerConfig"
      class="tree__content"
      :rows="nodesVisible"
      row-key="id"
      :class="contentClass"
      :style="contentStyle"
      :row-height="mergedProps.scrollerConfig?.rowHeight"
    >
      <template #default="{ row, index }">
        <TreeNode
          :node="row"
          :index
          :connectors
          :ui="mergedProps.ui"
          :node-el
        >
          <template
            v-if="$slots.node"
            #content
          >
            <slot
              name="node"
              :node="row"
              :index
            />
          </template>
        </TreeNode>
      </template>

      <!-- Drop indicator -->
      <template #inner-content>
        <TreeDropIndicator v-if="dndConfig?.enabled" />
      </template>

      <template
        v-if="nodesVisible.length === 0 || $slots['content-inner']"
        #inner
      >
        <slot
          v-if="nodesVisible.length === 0 && !loading && !searchError"
          name="no-data"
        >
          <TreeNoData
            :ui="mergedProps.ui"
          />
        </slot>
        <slot name="content-inner" />
      </template>
    </VirtualScroller>

    <slot
      v-if="loading || isInitializing"
      name="loading"
      :loading="loading || isInitializing"
    >
      <TreeLoading />
    </slot>

    <slot
      v-if="searchError"
      name="search-error"
      :error="searchError"
    >
      <Banner
        role="alert"
        variant="error"
        :label="$t('general.errorOccured')"
      />
    </slot>

    <slot name="inner" />
  </div>
</template>

<style scoped>
.tree {
  @apply flex flex-col overflow-auto;
}

.tree__content {
  @apply flex flex-col grow overflow-auto;
}
</style>
