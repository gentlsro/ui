// Types
import type { ITreeDmsError, ITreeDmsProps } from '../types/tree-dms-props.type'
import type { ITreeNode } from '../../Tree/types/tree-node.type'
import type { ITreeDmsUi } from '../tree-dms.theme'

// Theme
import { getTreeDmsClasses } from '../tree-dms.theme'

type IConfig<T extends IItem = IItem> = {
  injectionKey?: string
  props?: ITreeDmsProps<T>
}

export const TREE_DMS_INJECTION_KEY = Symbol('tree-dms')

function createStore<T extends IItem = IItem>(injectionKey?: string) {
  const injectionState = createInjectionState((payload?: IConfig<T>) => {
    const { props } = payload ?? {}
    let disposed = false
    onScopeDispose(() => disposed = true)

    const fileKey = computed(() => props?.fileKey === undefined ? 'file' : props.fileKey)

    const folderKey = computed(() => props?.folderKey === undefined ? 'folder' : props.folderKey)

    const noNodeIcon = computed(() => props?.noNodeIcon === undefined ? false : props.noNodeIcon)

    const modifiers = ref(props?.modifiers)

    /**
     * Configuration for the context menu
     */
    const contextMenuConfig = ref(props?.contextMenuConfig)

    // Styles: every part's classes, `ui` merged over the theme, resolved once for all nodes
    const ui = ref(props?.ui) as Ref<ITreeDmsUi | undefined>
    const classes = computed(() => getTreeDmsClasses(ui.value))

    // State
    const nodeSelected = ref<T>()
    const nodeContextMenu = ref<ITreeNode<T>>()
    const isContextMenuOpen = ref(false)
    const nodeEditing = ref<ITreeNode<T>>()
    const isLoadingByNodeId = ref<Record<ITreeNode<T>['id'], boolean>>({})
    const isCurrentlyAddingItem = ref(false)

    const hasNodeIcon = computed(() => {
      if (typeof noNodeIcon.value === 'boolean') {
        return {
          file: !noNodeIcon.value,
          folder: !noNodeIcon.value,
        }
      }

      return {
        file: !noNodeIcon.value?.file,
        folder: !noNodeIcon.value?.folder,
      }
    })

    function reportError(error: ITreeDmsError<T>) {
      if (props?.onError) {
        props.onError(error)
      } else {
        console.error(`[TreeDms] The ${error.action} failed`, error.error)
      }
    }

    const returnedData = {
      isActive: () => !disposed,
      reportError,
      // Utils
      fileKey,
      folderKey,
      modifiers,
      contextMenuConfig,
      ui,
      classes,

      // State
      nodeEditing,
      nodeSelected,
      nodeContextMenu,
      isContextMenuOpen,
      isLoadingByNodeId,
      isCurrentlyAddingItem,
      hasNodeIcon,
    }

    return returnedData
  }, { injectionKey })

  return injectionState
}

export function useTreeDmsStore<T extends IItem = IItem>(payload?: IConfig<T>) {
  let injectionKey = payload?.injectionKey ?? injectLocal(TREE_DMS_INJECTION_KEY, undefined)

  if (!injectionKey) {
    const uuid = generateUUID()
    provideLocal(TREE_DMS_INJECTION_KEY, uuid)
    injectionKey = uuid
  }

  const [useProvideTreeDmsStore, useConsumeTreeDmsStore] = createStore<T>(injectionKey)!

  return useConsumeTreeDmsStore() ?? useProvideTreeDmsStore(payload)
}
