import type { FuseResultMatch } from 'fuse.js'

export type IListItem<T = any> = {
  /**
   * The item reference (original object)
   */
  ref: T

  /**
   * The unique ID of the item
   */
  id: string

  /**
   * The label of the item
   */
  label: string

  /**
   * @deprecated Plain text alias for label. Use _matches for search highlighting.
   */
  _highlighted?: string

  /** Built-in search matches, with offsets in the normalized field values. */
  _matches?: readonly FuseResultMatch[]

  /**
   * The path of the item
   */
  path: string

  /**
   * The index of the item
   */
  index: number

  /**
   * Whether the item is new (to be added)
   */
  _isNew?: boolean

  /**
   * Whether the item is created (after being added)
   */
  _isCreate?: boolean
}
