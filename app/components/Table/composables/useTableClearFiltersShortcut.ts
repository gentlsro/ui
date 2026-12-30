// Constants
import { LAYER_SELECTOR } from '../../../constants/layer-selector.constant'

// Store
import { useTableStore } from '../stores/table.store'

type IShortcutTable = {
  /** Set on the table's own "Remove filters" menu, which is outside the table's element */
  menuId: string
  getElement: () => HTMLElement | undefined
  hasFilters: () => boolean
}

// Browser-only: mounted tables in mount order, so that Ctrl/Cmd+D reaches one table instead of every table on the page
const shortcutTables: IShortcutTable[] = []

// (hidden by `v-show`, a closed `<dialog>` or a closed Drawer, or detached by KeepAlive)
function isShown(el?: HTMLElement) {
  return !!el?.isConnected && (el.checkVisibility?.({ visibilityProperty: true }) ?? true)
}

/**
 * The table Ctrl/Cmd+D clears: the innermost one around the focus (or whose "Remove filters" menu has it), else the
 * last mounted one that is shown and has filters, inside the popup layer holding the focus when there is one. The rule
 * of the Form's shortcuts
 */
function getShortcutTable() {
  const active = document.activeElement
  const layer = active?.closest(LAYER_SELECTOR)
  // An inner table (a row detail) is mounted after the one around it
  const holder = shortcutTables.findLast(({ getElement, menuId }) => {
    return getElement()?.contains(active) || !!layer?.querySelector(`[data-clears-table="${CSS.escape(menuId)}"]`)
  })

  if (holder) {
    return holder.hasFilters() ? holder : undefined
  }

  return shortcutTables.findLast(({ getElement, hasFilters }) => {
    return hasFilters() && isShown(getElement()) && (!layer || layer.contains(getElement()!))
  })
}

/** Ctrl/Cmd+D clears the filters of one table; without filters to clear, the key stays the browser's */
export function useTableClearFiltersShortcut(payload: {
  menuId: string
  hasFilters: MaybeRefOrGetter<boolean>
  clear: () => void
}) {
  const { menuId, hasFilters, clear } = payload
  const uiStore = useUIStore()
  const { tableEl } = useTableStore()

  const table: IShortcutTable = {
    menuId,
    getElement: () => tableEl.value,
    hasFilters: () => toValue(hasFilters),
  }

  onMounted(() => shortcutTables.push(table))
  onBeforeUnmount(() => {
    const index = shortcutTables.indexOf(table)

    if (index !== -1) {
      shortcutTables.splice(index, 1)
    }
  })

  onKeyStroke(['d', 'D'], ev => {
    const isShortcut = (ev.ctrlKey || ev.metaKey) && !ev.shiftKey && !ev.altKey

    if (!isShortcut || ev.defaultPrevented || uiStore.isActiveElementInput() || getShortcutTable() !== table) {
      return
    }

    ev.preventDefault()
    clear()
  })
}
