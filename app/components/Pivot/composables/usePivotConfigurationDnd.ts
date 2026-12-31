// Functions
import { attachPointerDrag } from '../../../functions/pointer-drag'

import type { IPivotConfigurationRole } from '../functions/pivot-configuration-draft'

/** The entry being dragged: its list (`all` = the field list, which only hands out copies), entry key and measure. */
export type IPivotConfigurationDragSource = {
  list: IPivotConfigurationRole | 'all'
  field: string
  measureId?: string
}

/** Where a dragged entry lands: the list, its index among the other entries, the drop line's top in the list (px). */
export type IPivotConfigurationDrop = {
  list: IPivotConfigurationRole
  index: number
  line: number
}

const ENTRY_SELECTOR = '.pivot-configuration__item'

// A press on a control inside an entry keeps its own meaning.
const NO_DRAG_SELECTOR = '.pivot-configuration__no-drag, button, input, a, [role="menuitem"]'

/** The key that tells an entry apart within its list: the measure for values (a field can be measured twice). */
function getEntryKey(el: HTMLElement) {
  return el.dataset.measureId ?? el.dataset.field
}

/**
 * Drag and drop between the Pivot configuration's lists on ui-sdk's drag building blocks (`attachPointerDrag`), as
 * the List's and the Tree's: a copy of the entry follows the pointer after 3 px, the lists auto-scroll near their
 * edges, a line shows where the entry lands, Escape cancels (and never reaches the menu around it). Each list carries
 * `data-role` (`all` for the field list, which takes no drops); entries carry `data-field` (and `data-measure-id`).
 */
export function usePivotConfigurationDnd(options: {
  lists: () => Array<HTMLElement | null | undefined>
  onDrop: (source: IPivotConfigurationDragSource, drop: IPivotConfigurationDrop) => void
  onRemove?: (source: IPivotConfigurationDragSource) => void
}) {
  const dragged = ref<IPivotConfigurationDragSource>()
  const dropTarget = ref<IPivotConfigurationDrop>()
  const isOverRemoveZone = ref(false)

  function findListAtPoint(point: { x: number, y: number }) {
    const lists = options.lists()

    return document
      .elementsFromPoint(point.x, point.y)
      .find((el): el is HTMLElement => el instanceof HTMLElement && lists.includes(el))
  }

  function findDrop(point: { x: number, y: number }): IPivotConfigurationDrop | undefined {
    const source = dragged.value
    const list = findListAtPoint(point)
    const role = list?.dataset.role

    if (!list || !source || !role || role === 'all') {
      return undefined
    }

    // The dragged entry itself is not counted: in its own list the index is where it lands.
    const sourceKey = source.measureId ?? source.field
    const others = [...list.querySelectorAll<HTMLElement>(ENTRY_SELECTOR)]
      .filter(el => !(role === source.list && getEntryKey(el) === sourceKey))
    let index = others.findIndex(el => {
      const rect = el.getBoundingClientRect()

      return point.y < rect.y + rect.height / 2
    })

    if (index === -1) {
      index = others.length
    }

    const listTop = list.getBoundingClientRect().y - list.scrollTop
    const before = others[index]
    const after = others[index - 1]
    let line = 4

    if (before) {
      line = before.getBoundingClientRect().y - listTop - 3
    } else if (after) {
      line = after.getBoundingClientRect().bottom - listTop + 1
    }

    return { list: role as IPivotConfigurationRole, index, line }
  }

  const releases: Array<() => void> = []

  function attach() {
    detach()

    for (const list of options.lists()) {
      if (!list) {
        continue
      }

      let entry: HTMLElement | undefined

      const { release } = attachPointerDrag(list, {
        // A swipe browses the field list. Assigned entries reserve the gesture for immediate dragging.
        touchHold: list.dataset.role === 'all' ? 250 : undefined,
        accepts: event => {
          const target = event.target instanceof Element ? event.target : undefined
          entry = target?.closest<HTMLElement>(ENTRY_SELECTOR) ?? undefined

          return !!entry && list.contains(entry) && !target?.closest(NO_DRAG_SELECTOR)
        },
        preview: () => entry!,
        scroller: () => list,
        onStart: () => {
          const field = entry?.dataset.field

          if (!field) {
            return false
          }

          dragged.value = {
            list: list.dataset.role as IPivotConfigurationDragSource['list'],
            field,
            measureId: entry?.dataset.measureId,
          }
        },
        onMove: point => {
          const next = findDrop(point)
          const current = dropTarget.value
          const source = dragged.value
          const hoveredRole = findListAtPoint(point)?.dataset.role

          isOverRemoveZone.value = !!source && source.list !== 'all' && hoveredRole === 'all'

          if (next?.list !== current?.list || next?.index !== current?.index || next?.line !== current?.line) {
            dropTarget.value = next
          }
        },
        onEnd: (canceled, point) => {
          // The release can come before the last move was handled: resolve the target at the release point.
          const drop = canceled ? undefined : findDrop(point)
          const source = dragged.value
          const hoveredRole = canceled ? undefined : findListAtPoint(point)?.dataset.role
          dragged.value = undefined
          dropTarget.value = undefined
          isOverRemoveZone.value = false

          if (source && drop) {
            options.onDrop(source, drop)
          } else if (source && source.list !== 'all' && hoveredRole === 'all') {
            options.onRemove?.(source)
          }
        },
      })

      releases.push(release)
    }
  }

  function detach() {
    releases.splice(0).forEach(release => release())
  }

  onBeforeUnmount(detach)

  /** Whether the entry (`field`, or `measureId` for a value) is the one being dragged, to dim it in place. */
  function isDragged(list: IPivotConfigurationDragSource['list'], key: string) {
    const source = dragged.value

    return !!source && source.list === list && (source.measureId ?? source.field) === key
  }

  return { dragged, dropTarget, isOverRemoveZone, attach, detach, isDragged }
}
