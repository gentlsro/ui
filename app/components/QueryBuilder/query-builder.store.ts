// Types
import type { InjectionKey, Ref } from 'vue'
import type { IQueryBuilderRow } from './types/query-builder-row-props.type'
import type { IQueryBuilderDraggedItem } from './types/query-builder-dragged-item.type'

// Models
import type { TableColumn } from '../Table/models/table-column.model'
import type { IQueryBuilderProps } from './types/query-builder-props.type'

// Theme
import { getQueryBuilderClasses } from './query-builder.theme'

export const QUERY_BUILDER_ID_KEY = Symbol('__queryBuilderId')

/**
 * Color used to highlight all rows (including nested groups) of a hovered inline group
 */
export const QUERY_BUILDER_HIGHLIGHT_COLOR_KEY: InjectionKey<Ref<string | undefined>>
  = Symbol('__queryBuilderHighlightColor')

/** The inline builder's level colours (`--color-qb-level-*` in theme.css), cycled */
export function getQueryBuilderLevelColor(level: number) {
  return `var(--color-qb-level-${level % 5})`
}

type IConfig = {
  queryBuilderProps?: IQueryBuilderProps
  injectionKey?: string
}

function createStore(injectionKey?: string) {
  const injectionState = createInjectionState((payload?: IConfig) => {
    const { queryBuilderProps } = payload ?? {}

    // Data
    const columns = ref([]) as Ref<TableColumn<any>[]>
    const draggedItem = ref<IQueryBuilderDraggedItem | undefined>()
    const collapsedById = ref<Record<string | number, boolean>>({})

    const items = ref<IQueryBuilderRow[]>([])

    // Layout
    const queryBuilderEl = ref<HTMLElement>()
    const isSmallerScreen = ref(false)
    const hoveredItem = ref<IQueryBuilderRow | undefined>()

    // A newly added condition focuses its field once it mounts
    const itemIdToFocus = ref<string>()

    const allowNegation = computed(() => queryBuilderProps?.allowNegation === undefined ? false : queryBuilderProps.allowNegation)

    const maxNestingLevel = computed(() => queryBuilderProps?.maxLevel === undefined ? 3 : queryBuilderProps.maxLevel)

    const breakpoint = computed(() => queryBuilderProps?.breakpoint === undefined ? 1024 : queryBuilderProps.breakpoint)

    const getFilterComponentFnc = ref<IQueryBuilderProps['getFilterComponent']>(queryBuilderProps?.getFilterComponent)

    // Every part's classes, resolved once per builder
    const classes = computed(() => getQueryBuilderClasses(queryBuilderProps?.ui))

    const returnedData = {
      // Data
      columns,
      items,
      draggedItem,
      collapsedById,

      // Layout
      allowNegation,
      maxNestingLevel,
      queryBuilderEl,
      isSmallerScreen,
      hoveredItem,
      breakpoint,
      getFilterComponentFnc,
      itemIdToFocus,
      classes,
    }

    return returnedData
  }, { injectionKey })

  return injectionState
}

export function useQueryBuilderStore(payload?: IConfig) {
  let injectionKey = payload?.injectionKey ?? injectLocal(QUERY_BUILDER_ID_KEY, undefined)

  if (!injectionKey) {
    const uuid = generateUUID()
    provideLocal(QUERY_BUILDER_ID_KEY, uuid)
    injectionKey = uuid
  }

  const [useProvideQueryBuilderStore, useConsumeQueryBuilderStore] = createStore(injectionKey)!

  return useConsumeQueryBuilderStore() ?? useProvideQueryBuilderStore(payload)
}
