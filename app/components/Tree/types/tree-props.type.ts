import type { AllowedComponentProps, AriaAttributes, CSSProperties } from 'vue'

// Types
import type { ITreeNode } from './tree-node.type'
import type { ITreeNodeMeta } from './tree-node-meta.type'
import type { IBtnProps } from '../../Button/types/btn-props.type'
import type { ITreeDragMeta } from './tree-drag-meta.type'
import type { ICheckboxProps } from '../../Checkbox/types/checkbox-props.type'
import type { ITextInputProps } from '../../Inputs/TextInput/types/text-input-props.type'
import type { IVirtualScrollerProps } from '../../VirtualScroller/types/virtual-scroller-props.type'

// Constants
import type { TREE_DEFAULT_PROPS } from '../constants/tree-default-props.constant'

/** Tree owns its flattened node data and stable IDs; callers configure layout and scrolling. */
export type ITreeScrollerConfig<T extends IItem = IItem> = Partial<Omit<
  IVirtualScrollerProps<ITreeNode<T>>,
  'rows' | 'rowKey' | 'columns' | 'virtualizeColumns' | 'columnKey'
>>

export type ITreeProps<T extends IItem = IItem> = {
  /**
   * Whether to show connectors between nodes
   *
   * @default true
   */
  connectors?: boolean

  /**
   * The key to use for the id of the node
   *
   * @default 'id'
   */
  idKey?: string

  /**
   * The key to use for the children nodes
   *
   * @default 'children'
   */
  childrenKey?: string

  /**
   * The node that is focused
   */
  nodeFocused?: ITreeNode<T>

  /**
   * The node that is hovered
   */
  nodeHovered?: ITreeNode<T>

  /**
   * The key to use for the parent node
   *
   * @default 'parentId'
   */
  parentKey?: string

  /**
   * The key to use for the label of the node
   *
   * @default 'label'
   */
  labelKey?: string

  /**
   * Whether to show the loading component
   */
  loading?: boolean

  /**
   * The data (nodes) of the tree
   *
   * When the data changes, a node whose item (the same object), label and number of children are unchanged keeps
   * its row as it is. The rows read reactive items reactively, so a change of a reactive item re-renders its row;
   * a raw (non-reactive) item mutated in place re-renders only once its label or children change. To show other
   * changes of such an item, replace the item with a new object (or make the items reactive).
   */
  modelValue?: T[]

  /**
   * The maximum level of the tree
   */
  maxLevel?: number

  /**
   * The meta containing info if the current state of nodes
   * (e.g. if they are collapsed, or children are loaded, ...)
   */
  meta?: Record<string | number, Partial<ITreeNodeMeta>>

  /**
   * The element to use for the nodes
   */
  nodeEl?: string | any

  /**
   * When true, the keyboard navigation will be disabled
   */
  noKeyboard?: boolean

  /**
   * Scroller configuration
   */
  scrollerConfig?: ITreeScrollerConfig<T>

  /**
   * The search value
   */
  search?: string

  /**
   * Search configuration
   */
  searchConfig?: {
    /**
     * When false, the search will be disabled
     *
     * @default true
     */
    enabled?: boolean

    /**
     * When true, the parents of the nodes will be kept in the search results
     *
     * @default false
     */
    keepParents?: boolean

    /**
     * Defines whether an item should be considered for searching.
     *
     * - `false`: search only leaf items
     * - `true`: search all items (including parents)
     * - `fnc`: custom predicate per item
     *
     * @default false
     */
    includeInSearch?: boolean | ((payload: {
      item: T
      children: T[]
      parent?: T
    }) => boolean)

    /**
     * Function that is used for the search
     */
    fnc?: (
      search: string | undefined,
      nodes: ITreeNode<T>[],
    ) => ITreeNode<T>[] | Promise<ITreeNode<T>[]>

    /**
     * The extended search token for fuse.js library
     * https://www.fusejs.io/examples.html#extended-search
     *
     * @default "'" (contains)
     */
    fuseSearchToken?: "'" | '=' | '!' | '^' | '!^' | '$' | '!$'

    /**
     * Fuse.js options
     */
    fuseOptions?: IFuseOptions<T>

    /**
     * Props to pass to the search input
     */
    inputProps?: ITextInputProps & AllowedComponentProps
  } | undefined

  /**
   * Actions configuration
   */
  actionsConfig?: {
    /**
     * Whether the actions are enabled
     */
    enabled?: boolean

    /**
     * The props to pass to the collapse all / expand all buttons
     */
    btnProps?: IBtnProps & AllowedComponentProps

    /**
     * Whether to automatically load children nodes when expanding all nodes
     */
    autoLoadChildrenOnExpandAll?: boolean
  } | undefined

  /**
   * Collapsing configuration
   */
  collapseConfig?: {
    /**
     * By default, we assume that a node has children (~ the collapse button is shown)
     * until proven otherwise (~ by clicking the collapse button).
     *
     * This function can be used to override this behavior.
     */
    hasChildrenFnc?: (node: T) => boolean

    /**
     * When true, the tree nodes will be shown even if their parents are collapsed
     * when searching (while a search query is set; a custom `searchConfig.fnc` narrowing the nodes without a query
     * keeps the collapsed parents collapsed). Collapsing a row during the search hides its matches for that search
     * only, the stored collapsed state (`meta`) is not changed.
     *
     * @default true
     */
    showCollapsedWhenSearched?: boolean

    /**
     * Whether the collapse button takes space in case there are no children
     */
    btnTakesSpace?: boolean

    /**
     * The props to pass to the collapse button; an `aria-label` here replaces
     * the default expand / collapse name
     */
    btnProps?: IBtnProps & AllowedComponentProps & AriaAttributes

    /**
     * Expanded level on init
     *
     * For example, if set to 1, the first level of nodes will be expanded on init
     *
     * @default 0 (no levels expanded on init)
     */
    expandedLevelOnInit?: number
  }

  dndConfig?: {
    /**
     * Whether the drag and drop is enabled
     */
    enabled?: boolean

    /**
     * The mode used for dropping the node
     *
     * @default 'parent'
     *
     * - `parent`: The node will be dropped as a child of the parent node
     * - `place`: The node will be dropped at specific place (e.g. above or below a node)
     */
    dropMode?: 'parent' | 'place'

    /**
     * Function that is used to check if a node can be picked up at all (a node it refuses gets no drag)
     *
     * Use-case: rows that keep their place, like pinned entries or group headers
     */
    canBeDragged?: (payload: {
      node: ITreeNode<T>
      nodeMeta?: ITreeNodeMeta
    }) => boolean

    /**
     * Function that is used to check if the draged node can be dropped at given node
     */
    canBeDropped?: (payload: {
      draggedNode: ITreeNode<T>
      targetNode?: ITreeNode<T>

      /**
       * Where the node would be placed relative to `targetNode` (with `dropMode = place`)
       */
      placement?: 'above' | 'below'
      nodeById: Record<string, ITreeNode<T>>
      nodeMetaById: Record<string, ITreeNodeMeta>
    }) => boolean

    /**
     * Function used to get the parent node when dropping over some node
     * Return `null` or `undefined` if no parent node is found
     *
     * This is useful when we have a structure of different "types" of nodes,
     * let's say "ITEM" and "GROUP"
     *
     * Obviously, we cannot drop "ITEM" on an "ITEM", so use this fnc to return the
     * parent "GROUP" node (if there is any)
     *
     * NOTE: This is relevant only for `dropMode = parent`
     */
    getParentNode?: (payload: {
      childrenKey: string
      dragMeta: ITreeDragMeta<T>
      draggedNode: ITreeNode<T>
      targetNode?: ITreeNode<T>
      nodeById: Record<string, ITreeNode<T>>
      nodeMetaById: Record<string, ITreeNodeMeta>
    }) => ITreeNode<T> | undefined | null

    /**
     * Function that is called before a node is moved
     * Must return the (adjusted) node or throw an error to prevent the move
     *
     * Use-case: Call API
     */
    onBeforeMove?: (payload: {
      node: ITreeNode<T>
      target?: ITreeNode<T> | null
      targetParent?: ITreeNode<T> | null
      nodeById: Record<string, ITreeNode<T>>
      nodeMetaById?: Record<string, ITreeNodeMeta>
    }) => T | Promise<T>

    /**
     * Function that is called when a node is moved
     */
    onMoved?: (payload: {
      node: ITreeNode<T>
      target?: ITreeNode<T> | null
      targetParent?: ITreeNode<T> | null
      nodeById: Record<string, ITreeNode<T>>
      nodeMetaById?: Record<string, ITreeNodeMeta>
      placement?: 'above' | 'below'
    }) => void | Promise<void>

    /**
     * Reports drags outside this tree so the page can handle drops on a canvas or another target.
     * Dropping outside this tree leaves the node in its current position within the tree.
     *
     * - `move`: each drag update while the pointer is outside this tree
     * - `return`: the pointer re-entered this tree
     * - `drop`: the user released the node outside this tree
     * - `cancel`: the drag ended outside this tree after Escape or sensor cancellation
     *
     * A drag reports at most one `drop` or `cancel`, and only outside this tree.
     * A `drop` can arrive without a preceding `move`.
     * Coordinates use viewport pixels, matching `PointerEvent.clientX` and `clientY`.
     */
    onDragOutside?: (payload: {
      phase: 'move' | 'return' | 'drop' | 'cancel'
      draggedNode: ITreeNode<T>
      x: number
      y: number
    }) => void
  }

  /**
   * A definition of how to load children nodes
   */
  loadChildrenConfig?: {
    /**
     * Function to be used for loading the children nodes
     */
    fnc: (node: ITreeNode<T>) => Promise<any> | any

    /**
     * Key to get the payload from the `fnc` response
     */
    payloadKey?: string
  }

  /**
   * The selected nodes
   */
  selection?: T | string | number | any[] | null

  /**
   * The selection configuration
   */
  selectionConfig?: {
    /**
     * If true, when item is selected, only the 'id' will be emitted, not
     * the whole item
     */
    emitKey?: boolean

    /**
     * Whether the selection is enabled
     */
    enabled?: boolean

    /**
     * Whether the selection can be cleared
     */
    clearable?: boolean

    /**
     * Whether the selection is multi-select
     */
    multi?: boolean

    /**
     * The props to pass to the select checkbox
     */
    checkboxProps?: ICheckboxProps & AllowedComponentProps

    /**
     * Custom function to determine whether a node is selected
     */
    isNodeSelected?: (payload: {
      node: ITreeNode<T>
      selection: ITreeProps['selection']
    }) => boolean | null

    /**
     * Function that is called before a node is selected
     *
     * Return `false` to prevent the selection from happening, any other value
     * will not do anything
     */
    beforeSelect?: (payload: {
      node: ITreeNode<T>
      ev?: MouseEvent | KeyboardEvent
    }) => void | boolean | undefined | Promise<void | boolean | undefined>
  }

  /**
   * Sorting configuration
   */
  sortingConfig?: {
    /**
     * When false, the sorting will be disabled
     *
     * @default true
     */
    enabled?: boolean

    /**
     * The sorting itemscons
     */
    sortBy?: SortItem[]
  }

  /**
   * Visual configuration
   */
  ui?: {
    /**
     * Class to apply to the tree container
     */
    containerClass?: (payload: {
      defaults: ReturnType<typeof TREE_DEFAULT_PROPS['ui']['containerClass']>
    }) => ClassType

    /**
     * Style to apply to the tree container (wrapper)
     */
    containerStyle?: () => CSSProperties

    /**
     * Class to apply to the tree content (the section containing the nodes)
     */
    contentClass?: (payload: {
      defaults: ReturnType<typeof TREE_DEFAULT_PROPS['ui']['contentClass']>
    }) => ClassType

    /**
     * Style to apply to the content
     */
    contentStyle?: () => CSSProperties

    /**
     * Class to apply to the nodes
     */
    nodeClass?: ((payload: {
      node: T
      index: number
      defaults: ReturnType<typeof TREE_DEFAULT_PROPS['ui']['nodeClass']>
    }) => ClassType)

    /**
     * Style to apply to the nodes
     */
    nodeStyle?: ((payload: {
      node: T
      index: number
    }) => CSSProperties)

    /**
     * Class to apply to the node content (excluding the collapse button)
     */
    nodeContentClass?: ((payload: {
      node: T
      index: number
      defaults: ReturnType<typeof TREE_DEFAULT_PROPS['ui']['nodeContentClass']>
    }) => ClassType)

    /**
     * Style to apply to the node content (excluding the collapse button)
     */
    nodeContentStyle?: ((payload: {
      node: T
      index: number
    }) => CSSProperties)

    /**
     * Class to apply to the no data component
     */
    noDataClass?: (payload: {
      defaults: ReturnType<typeof TREE_DEFAULT_PROPS['ui']['noDataClass']>
    }) => ClassType

    /**
     * Style to apply to the no data component
     */
    noDataStyle?: () => CSSProperties

    /**
     * Class to apply to the tree actions (wrapper)
     */
    actionsClass?: (payload: {
      defaults: ReturnType<typeof TREE_DEFAULT_PROPS['ui']['actionsClass']>
    }) => ClassType

    /**
     * Style to apply to the tree actions (wrapper)
     */
    actionsStyle?: () => CSSProperties

    /**
     * Class to apply to the tree search
     */
    searchClass?: (payload: {
      defaults: ReturnType<typeof TREE_DEFAULT_PROPS['ui']['searchClass']>
    }) => ClassType

    /**
     * Class to apply to the tree search
     */
    searchStyle?: () => CSSProperties

    /**
     * Margin (left) for the tree nodes. Uses regular CSS `margin-left` syntax
     */
    nodePadding?: string
  }
}
