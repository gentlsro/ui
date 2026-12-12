export type TableFeature
  = | 'search'
    | 'queryBuilder'
    | 'queryBuilderDialog'
    | 'filterChips'
    | 'quickFilters' // Allow pinning from column menus. Configured quick filters work without it.
    | 'export'
    | 'autofit'
    | 'freeze'
    | 'columnSelection'
    | 'layouts'
    | 'grouping' // The grouping chips (and the Group by menu); `v-model:group-by` works without it
    | 'selection' // Shows the toolbar for the selection button (`selectionConfig.enabled`) when nothing else needs it
    | 'sorting' // This is technically not a feature, we just need to know if the sorting should be shown in the toolbar
