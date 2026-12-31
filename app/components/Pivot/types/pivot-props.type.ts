// Store
import type { usePivotStore } from '../stores/pivot.store'

// Constants
import type { IPivotUi } from '../pivot.theme'
import type { PivotItem } from '../models/pivot-item.model'
import type { IPivotPerformanceConfig } from '../constants/pivot-performance.constant'

export type IPivotProps<T = IItem> = {
  /**
   * Whether row headers emit click:row interactions
   */
  rowClickable?: boolean

  /**
   * Whether value cells emit click:cell interactions
   */
  cellClickable?: boolean

  /**
   * Hides the Pivot's own filters, for an app that filters the data itself
   */
  noFilters?: boolean

  /**
   * The title of the pivot
   */
  title?: string | (() => string)

  /**
   * Explicitly provided data
   */
  data?: T[]

  /**
   * Pivot items
   */
  items?: PivotItem<T>[]

  /**
   * Pivot configuration
   */
  config?: {
    /**
     * Whether to use an empty row between pivot rows
     */
    useEmptyRow?: boolean

    /**
     * Width of the left panel in px
     */
    leftPanelWidth?: string

    /**
     * Show value measures as rows instead of columns (Power BI "Show values on rows")
     */
    valuesOnRows?: boolean

    /**
     * Width of the synthetic measure label column
     */
    measureColumnWidth?: string
  }

  collapseConfig?: {
    /**
     * Expanded level on init
     *
     * For example, if set to 1, the first level of nodes will be expanded on init
     *
     * @default 0 (no levels expanded on init)
     */
    expandedLevelOnInit?: number
  }

  /**
   * Minimum width of a row column in px
   */
  minimumColumnWidth?: number

  /**
   * Client-side transform warning thresholds
   */
  performance?: IPivotPerformanceConfig

  /**
   * Set the `loading` state manually
   */
  loading?: boolean

  /**
   * Load data configuration
   */
  loadData?: {
    /**
     * The key to use for the items from the server response
     */
    payloadKey?: string

    /**
     * The key to use for the total count of items from the server response
     */
    countKey?: string

    /**
     * The function to use for fetching the data
     */
    fnc?: (payload: {
      getStore: () => any // This is a workaround to avoid the circular reference
    }) => any | Promise<any>

    /**
     * Whether to fetch data immediately (= this will use `await` to fetch the data)
     */
    immediate?: boolean

    /**
     * A function that gets called when the data is fetched
     * You can use this to modify to response to map the data or whatever
     */
    onFetch?: (payload: {
      res: any
      getStore: () => any // This is a workaround to avoid the circular reference
    }) => any
  }

  /**
   * Classes for the parts, merged over `pivotTheme` (a class that conflicts with a default replaces it). The
   * root's style goes on the component itself (`style`)
   */
  ui?: IPivotUi
}
