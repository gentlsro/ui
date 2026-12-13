<script setup lang="ts" generic="T extends IItem = IItem">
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
  classes,
  nodePadding,
  nodeClass,
  nodeStyle,
  treeId,
  activeDescendantId,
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
syncRefs(toRef(props, 'nodePadding'), nodePadding)
syncRefs(toRef(props, 'nodeClass'), nodeClass)
syncRefs(toRef(props, 'nodeStyle'), nodeStyle)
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
</script>

<template>
  <div
    ref="treeEl"
    data-slot="tree"
    class="tree"
    :class="classes.base"
  >
    <slot
      v-if="searchConfig?.enabled || actionsConfig?.enabled || $slots.search"
      name="search"
      :ui="mergedProps.ui"
      :search-config="mergedProps.searchConfig"
      :actions-config="mergedProps.actionsConfig"
    >
      <TreeSearch
        v-model:search="search"
        :search-config="mergedProps.searchConfig"
        :actions-config="mergedProps.actionsConfig"
      >
        <template #actions>
          <slot name="actions" />
        </template>
      </TreeSearch>
    </slot>

    <!-- The tree: focus stays on it, `aria-activedescendant` names the node the keyboard is on -->
    <ScrollArea
      v-if="!loading && !isInitializing"
      orientation="vertical"
      class="grow"
      :ui="{ scrollbar: 'peer-data-[dragging]/tree:invisible' }"
    >
      <template #viewport="{ bind }">
        <VirtualScroller
          :id="treeId"
          ref="scrollerEl"
          :bind-scroll-area="bind"
          v-bind="mergedProps.scrollerConfig"
          role="tree"
          :aria-label="ariaLabel"
          :aria-labelledby="ariaLabelledby"
          :aria-multiselectable="selectionConfig?.enabled && selectionConfig?.multi ? 'true' : undefined"
          :aria-activedescendant="activeDescendantId"
          data-tree-content
          class="tree__content"
          :class="classes.content"
          :rows="nodesVisible"
          row-key="id"
          :row-height="mergedProps.scrollerConfig?.rowHeight"
        >
          <template #default="{ row, index }">
            <TreeNode
              :node="row"
              :index
              :connectors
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
              <TreeNoData />
            </slot>
            <slot name="content-inner" />
          </template>
        </VirtualScroller>
      </template>
    </ScrollArea>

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
