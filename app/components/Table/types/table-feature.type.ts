export type TableFeature
  = | 'search'
    | 'queryBuilder'
    | 'queryBuilderDialog'
    | 'filterChips'
    | 'export'
    | 'autofit'
    | 'freeze'
    | 'columnSelection'
    | 'layouts'
    | 'grouping' // The grouping chips (and the Group by menu); `v-model:group-by` works without it
    | 'sorting' // This is technically not a feature, we just need to know if the sorting should be shown in the toolbar
