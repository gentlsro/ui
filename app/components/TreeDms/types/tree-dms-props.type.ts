// Types
import type { ITreeProps } from '../../Tree/types/tree-props.type'
import type { ITreeDmsUi } from '../tree-dms.theme'

/** What a failed callback reports through `onError` */
export type ITreeDmsError<T extends IItem = IItem>
  = | { action: 'create' | 'rename' | 'delete' | 'move', item: T, error: unknown }
  // (without `item` when the dropped files could not be read)
    | { action: 'drop', item?: ProcessedItem, error: unknown }

export type ITreeDmsProps<T extends IItem = IItem> = {
  /**
   * The items
   */
  modelValue?: T[]

  /**
   * The label to display in the header
   */
  label?: string | (() => string)

  /** Show collapse all and expand all inside the search field when available. */
  togglesInSearch?: boolean

  /**
   * The key to use for the file items
   */
  fileKey?: string

  /**
   * The key to use for the folder items
   */
  folderKey?: string

  /**
   * Props to be passed to the `Tree` component
   */
  treeProps?: ITreeProps<T>

  /**
   * Configuration for the context menu
   */
  contextMenuConfig?: {
    /**
     * Whether the context menu is enabled
     */
    enabled?: boolean

    /**
     * A function to extend the options of the context menu for given item
     */
    extendOptions?: (payload: {
      item?: T
    }) => Array<IBtnProps & { id: string }>

    /**
     * A function to adjust the final options of the context menu for given item
     * (the built-in ones are `new-file`, `new-folder`, `rename` and `delete`)
     */
    getOptions?: (payload: {
      item?: T
      options: Array<IBtnProps & { id: string }>
    }) => Array<IBtnProps & { id: string }>

    /**
     * A function to provide initial values (e.g. a prefilled label) for an item
     * created from the context menu
     */
    newItem?: (payload: {
      type: string
      parent?: T
    }) => Partial<T>

    /**
     * When the delete asks before deleting: `always` (default), or `on-request`, when `onItemDelete` answers
     * `{ confirm }` with the question; the question's button then calls it again with `confirmed: true`
     */
    deleteConfirmation?: 'always' | 'on-request'
  }

  /**
   * Modifiers are a set of functions that define how the component behaves
   */
  modifiers?: {
    /**
     * A function that gets called after a item is created
     *
     * Return the (adjusted) item or throw an error to prevent the create
     *
     */
    onItemCreate?: (payload: {
      item: T
      parent?: T | null
    }) => T | Promise<T>

    /**
     * A function that gets called after a item is renamed
     *
     * Return the (adjusted) item or throw an error to prevent the rename
     *
     */
    onItemRename?: (payload: {
      item: T
      parent?: T | null
    }) => T | Promise<T>

    /**
     * A function that gets called after a item is deleted
     *
     * Throw an error to prevent the delete. With `deleteConfirmation: 'on-request'`, return `{ confirm }` to ask
     * the question first
     *
     */
    onItemDelete?: (payload: {
      item: T
      parent?: T | null
      confirmed?: boolean
    }) => void | { confirm: string } | Promise<void | { confirm: string }>

    /**
     * A function that gets called after a item is moved
     *
     * Return the (adjusted) item or throw an error to prevent the move
     *
     */
    onItemMove?: (payload: {
      item: T
      parent?: T | null
    }) => T | Promise<T>
  }

  /**
   * Called when a callback (`modifiers`, `dropZoneConfig.fnc`) throws: the change was not made, so tell the user why.
   * Without it, the error is logged to the console
   */
  onError?: (error: ITreeDmsError<T>) => void

  /**
   * Whether to hide the icons for the nodes
   */
  noNodeIcon?: boolean | { file?: boolean, folder?: boolean }

  /**
   * Drop configuration
   */
  dropZoneConfig?: {
    /**
     * Whether files can be dropped on the tree
     *
     * @default true
     */
    enabled?: boolean

    /**
     * Creates the item for a dropped file or folder. Throw an error to skip it (a folder with everything in it)
     */
    fnc?: (payload: {
      item: ProcessedItem
      file?: File
      parent?: T | null
      fileKey?: string
      folderKey?: string
    }) => T | Promise<T>
  }

  /**
   * Classes for the TreeDms's own parts, merged over the theme (`tree-dms.theme.ts`). The Tree's parts go through
   * `treeProps.ui`
   */
  ui?: ITreeDmsUi
}
