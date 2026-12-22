<script setup lang="ts">
// The Selector's menu: ui-sdk's Combobox (popup, keyboard, highlight, ARIA) around the List, which keeps the data
// (loading, search, groups, sorting, adding), the rows' content and the slots. The combobox mounts on the first open,
// so a closed Selector renders no VDOM
import { createTypeahead, isTypeaheadKey } from '@ui-sdk/core'
import { ComboboxList, createComboboxController } from '@ui-sdk/vue/combobox'
import type { PopupPlacement } from '../../composables/usePopupPosition'

// Types
import type { IListItem } from '../List/types/list-item.type'
import type { IListProps } from '../List/types/list-props.type'
import type { ISelectorProps } from './types/selector-props.type'
import type { ISelectorEmits } from './types/selector-emits.type'

// Functions
import { cn } from '../../theme/tv'
import { getElementSize } from '#layers/utilities/app/functions/get-element-size'
import { LIST_COMBOBOX_KEY } from '../List/composables/useListCombobox'
import SelectorCombobox from './SelectorCombobox.vue'
import { useFixedBodyLock } from '../../composables/useFixedBodyLock'
import { isListItemSelected } from '../List/functions/helpers/is-list-item-selected'
import { useOverlayPresentation } from '../../composables/useOverlayPresentation'
import { isContentSizedFrame } from '../../utils/content-sized-frame'

// Store
import { useSelectorStore } from './stores/selector.store'

type IProps = Pick<
  ISelectorProps,
  | 'listProps' | 'menuProps' | 'label' | 'noMenuMatchWidth' | 'optionKey'
  | 'optionLabel' | 'emitKey' | 'noFilter' | 'noSort' | 'clearable' | 'multi'
  | 'loadData' | 'clearOptionsOnMenuHide' | 'noSearch' | 'noBorder' | 'variant'
>
& {
  referenceEl?: any
  placement: PopupPlacement
  emits: ISelectorEmits

  /**
   * The List's id
   */
  listId: string

  /**
   * The field's control, which the menu's popup sits in
   */
  controlId: string

  /**
   * Presses on these elements (the field's own parts, which toggle the menu) do not close it
   */
  ignoredEls?: string[]
}

const props = defineProps<IProps>()

const emit = defineEmits<{
  (e: 'beforeShow' | 'show' | 'hide'): void

  /**
   * `restoreFocus` false: the focus left on its own (Tab), the control does not take it back
   */
  (e: 'beforeHide', payload: { restoreFocus: boolean }): void
}>()

// Store
const {
  model,
  addedItems,
  isPickerActive,
  search,
  options,
  isLoading,
} = useSelectorStore()
const uiStore = useUIStore()

// Layout
const contentHeight = ref<number>()
const listEl = useTemplateRef('listEl')
const contentEl = shallowRef<HTMLElement>()
const placement = defineModel<PopupPlacement>('placement')
// The first opening mounts this component: it opens once mounted, when the presentation is known, with everything
// (events, page pin, placement) a later opening does
const isReady = ref(false)
const isOpen = computed(() => isReady.value && isPickerActive.value)
const { isSheet: useSheet } = useOverlayPresentation({
  kind: 'combobox',
  isOpen,
})

onMounted(() => {
  isReady.value = true
})

const contentId = `${props.listId}-menu`
const suppressSearchFocus = ref(false)
let suppressFocusFrame = 0

function clearSuppressSearchFocus() {
  if (suppressFocusFrame) {
    cancelAnimationFrame(suppressFocusFrame)
    suppressFocusFrame = 0
  }

  suppressSearchFocus.value = false
}

onScopeDispose(clearSuppressSearchFocus)

// Mounted on the first open, kept after. The combobox mounts closed and opens a tick later: one created already
// open is an "initial" open for @ui-sdk (`popup.js`), which shows it without its opening animation (a sheet just
// appears) and moves no focus into it, unlike every later open
const isMounted = ref(false)
const isComboboxOpen = ref(false)

watch(isOpen, isActive => {
  if (isActive && !isMounted.value) {
    isMounted.value = true
    nextTick(() => {
      isComboboxOpen.value = isPickerActive.value
    })

    return
  }

  isComboboxOpen.value = isActive
})

const isPlacedAbove = computed(() => !!placement.value?.startsWith('top'))

const requestedPlacement = computed(() => {
  const [side = 'bottom', align = 'start'] = (props.menuProps?.placement ?? 'bottom').split('-')

  return { side: side as 'top' | 'bottom' | 'left' | 'right', align: align as 'start' | 'center' | 'end' }
})

const isWidthMatched = computed(() => !props.noMenuMatchWidth)

const listProps = computed(() => {
  const own = props.listProps ?? {}
  const separateField = props.variant === 'filled' && isWidthMatched.value && !useSheet.value && !props.noSearch

  return {
    ...own,
    ...(props.emitKey ? { selectionConfig: { emitKey: true } } : {}),
    ...(props.noFilter ? { searchConfig: { enabled: false } } : {}),
    ...(props.noSort ? { sortingConfig: { enabled: false } } : {}),
    ui: {
      ...own.ui,
      search: cn(
        'shrink-0 border-line-soft p-0',
        separateField ? 'border-y' : isPlacedAbove.value ? 'border-t' : 'border-b',
        own.ui?.search,
      ),
      content: cn('py-2', own.ui?.content),
    },
  } as IListProps
})

// The List inside, through the combobox hook
const listStore = shallowRef<any>()
const typeahead = createTypeahead()

const rows = computed<Array<IListItem | IGroupRow>>(() => listStore.value?.listItems.value ?? [])

function isGroup(row: IListItem | IGroupRow): row is IGroupRow {
  return 'isGroup' in row
}

/**
 * The combobox's items: the rows without the group headers, by their id
 */
const items = computed(() => {
  const disabledFnc = props.listProps?.disabledFnc

  return rows.value
    .filter(row => !isGroup(row))
    .map(row => ({
      value: String(row.id),
      label: String((row as IListItem).label ?? ''),
      disabled: !!disabledFnc?.(row as IListItem),
    }))
})

/**
 * Each row's index among the items; -1 for a group header
 */
const itemIndexes = computed(() => {
  let index = -1

  return rows.value.map(row => isGroup(row) ? -1 : ++index)
})

const rowById = computed(() => {
  return rows.value.reduce<Record<string, IListItem>>((agg, row) => {
    if (!isGroup(row)) {
      agg[String(row.id)] = row
    }

    return agg
  }, {})
})

function isSelected(row: IListItem) {
  const store = listStore.value

  return !!store && isListItemSelected({
    item: row,
    selection: store.selection.value,
    itemKey: store.itemKey.value,
    emptyValue: store.selectionConfig.value?.emptyValue,
  })
}

/**
 * The combobox shows the List's selection, by the rows' ids
 */
const comboValue = computed(() => {
  const selected = rows.value
    .filter((row): row is IListItem => !isGroup(row) && isSelected(row))
    .map(row => String(row.id))

  return props.multi ? selected : (selected[0] ?? null)
})

/**
 * A pick (Enter, a press): the List's selection rules decide (deselect, added items, events)
 */
function choose(row?: IListItem) {
  if (!row) {
    return
  }

  listStore.value?.handleSelect(row)

  // A multi selection's added item keeps its text selected: the next one types over it
  if (props.multi && '_isNew' in row) {
    nextTick(() => listEl.value?.element?.parentElement?.querySelector<HTMLInputElement>('input[data-cy="list-search"]')?.select())
  }
}

function handleValueChange(next: unknown, details: { cancel: () => void }) {
  details.cancel()

  if (props.multi) {
    const previous = new Set(comboValue.value as string[])
    const nextKeys = new Set((next as string[] | null) ?? [])
    const toggled = [...nextKeys].find(key => !previous.has(key))
      ?? [...previous].find(key => !nextKeys.has(key))

    choose(toggled ? rowById.value[toggled] : undefined)
  } else {
    choose(isNil(next) ? undefined : rowById.value[String(next)])
  }
}

provideLocal(LIST_COMBOBOX_KEY, {
  store: listStore,
  loadedSearch: ref<string>(),
  // The single selected option pressed again: the combobox reports no change, the List may still clear it
  onRowPress: row => {
    if (!props.multi && isSelected(row)) {
      choose(row)
    }
  },
})

const controller = createComboboxController<string, boolean>()

// The input's text. It is the search, except while an input method composes (a Japanese conversion, a dead key's
// accent): the field shows the composed text, the search (filtering, loading) waits for the committed one
const query = ref(search.value ?? '')

watch(search, value => {
  query.value = value ?? ''
}, { flush: 'sync' })

// A composition cut short by closing the menu leaves its text in the query while the search did not change (still
// empty): the menu opens again showing the search
watch(isOpen, isActive => {
  if (!isActive) {
    query.value = search.value ?? ''
  }
}, { flush: 'sync' })

// Enter picks the first match, also of a search the menu opened with (`true` waits for one typed in it), never a row
// left from another search. Rows the parent filters itself (`noFilter`) are matches only once it has seen the search
const autoHighlight = computed(() => {
  if (!search.value) {
    return 'selected'
  }

  if (listStore.value?.isSearchApplied.value) {
    return 'always'
  }

  return !listStore.value?.searchesRemotely.value
})

function handleQueryChange(
  text: string,
  details: { reason: string, composing?: boolean, cancel: () => void },
) {
  // The query is the search: the combobox's own requests (the picked label) are refused
  if (details.reason !== 'input-change' || props.noSearch) {
    details.cancel()

    return
  }

  query.value = text

  if (!details.composing) {
    search.value = text
  }
}

/**
 * Without the search, typing jumps to the next option whose label starts with the typed text
 */
const TABBABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]',
  '[contenteditable="true"]',
].join(', ')

/**
 * Tab moves on from the field as from any other: the popup sits in the control's DOM, so the browser's next stop
 * would be the control itself, which opens the menu again. The focus leaving closes the menu (`focus-out`)
 */
function handleTab(ev: KeyboardEvent) {
  const control = document.getElementById(props.controlId)
  const popup = document.getElementById(contentId)
  const tabbables = [...document.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR)]
    .filter(el => el.tabIndex >= 0 && !popup?.contains(el) && el.checkVisibility())
  const index = control ? tabbables.indexOf(control) : -1
  const target = index === -1 ? undefined : tabbables[index + (ev.shiftKey ? -1 : 1)]

  if (target) {
    ev.preventDefault()
    target.focus()
  }
}

function handleSearchKeydown(ev: KeyboardEvent) {
  if (ev.key === 'Tab' && !ev.altKey && !ev.ctrlKey && !ev.metaKey) {
    handleTab(ev)

    return
  }

  if (!props.noSearch || !isTypeaheadKey(ev) || ev.key === ' ') {
    return
  }

  ev.preventDefault()
  const labels = items.value.map(item => item.disabled ? '' : item.label)
  const highlighted = controller.getHighlighted()
  const current = items.value.findIndex(item => item.value === highlighted)
  const index = typeahead(ev.key, labels, current)

  if (index !== -1) {
    controller.highlight(items.value[index]!.value)
  }
}

function handleHighlight(_value: unknown, details: { index: number, event?: Event }) {
  // Only a keyboard move scrolls; the pointer is already over the row
  if (details.event && !(details.event instanceof KeyboardEvent)) {
    return
  }

  const row = itemIndexes.value.indexOf(details.index)

  if (row >= 0) {
    listStore.value?.listEl.value?.scrollTo(row, { align: 'auto' })
  }
}

function isFieldPart(target: EventTarget | null | undefined) {
  // (the popup sits in the field's DOM, in the top layer)
  return target instanceof Element
    && !target.closest(`#${contentId}`)
    && [...props.ignoredEls ?? [], ...props.menuProps?.ignoreClickOutside ?? []]
      .some(selector => typeof selector === 'string' && !!target.closest(selector))
}

// Track viewport resize timestamps so a scroll-snap sheet's transient scroll clamp or
// IntersectionObserver miss during an orientation or fold resize is never mistaken for a swipe-dismiss.
let lastViewportResizeAt = 0

function getSheetEl() {
  return contentEl.value ?? document.getElementById(contentId)
}

if (import.meta.client) {
  const markViewportResize = () => {
    lastViewportResizeAt = performance.now()
  }

  useEventListener(window, 'resize', markViewportResize)
  useEventListener(window.visualViewport, 'resize', markViewportResize)

  // Growing the viewport height (e.g. phone-landscape -> phone-portrait) can transiently clamp the
  // scroll-snap host's scrollTop to 0 before ResizeObserver runs relayout; block that synthetic scrollend
  // so the sheet stays open and relayout repositions it cleanly.
  useEventListener(
    window,
    'scrollend',
    ev => {
      const sheetEl = getSheetEl()

      if (
        isPickerActive.value
        && useSheet.value
        && sheetEl?.parentElement === ev.target
        && performance.now() - lastViewportResizeAt < 350
      ) {
        ev.stopImmediatePropagation()
      }
    },
    { capture: true },
  )
}

function handleOpenChange(next: boolean, details: { reason: string, event?: Event, cancel: () => void }) {
  details.cancel()

  // A pick closes the single Selector through the List's `select:item`
  if (details.reason === 'item-press') {
    return
  }

  // Ignore spurious scroll-snap swipe dismisses fired right after a viewport orientation/fold resize
  if (!next && details.reason === 'swipe' && performance.now() - lastViewportResizeAt < 350) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        getSheetEl()?.getAnimations().forEach(animation => animation.finish())
      })
    })

    return
  }

  // The field opens and closes the menu itself
  if (!next && details.reason === 'outside-press' && isFieldPart(details.event?.target)) {
    return
  }

  // A press on the field moves the focus from the search to the control: the field's click toggles the menu, so
  // closing here would let that click open it again
  if (
    !next
    && details.reason === 'focus-out'
    && details.event instanceof FocusEvent
    && isFieldPart(details.event.relatedTarget)
  ) {
    return
  }

  // The press closes only the menu, not the dialog, drawer or menu the Selector is in
  if (!next && details.reason === 'outside-press' && details.event) {
    takeOutsidePress(details.event)
  }

  isFocusLeaving = !next && details.reason === 'focus-out'
  isPickerActive.value = next
  isFocusLeaving = false
}

let isFocusLeaving = false

// A press outside a frame sized to its content only blurs it
useEventListener(
  () => (isContentSizedFrame.value && isPickerActive.value && !props.menuProps?.persistent ? window : undefined),
  'blur',
  () => {
    isFocusLeaving = true
    isPickerActive.value = false
    isFocusLeaving = false
  },
)

// Open and close: the Selector's events
watch(isOpen, isActive => {
  if (isActive) {
    if (!shouldAutofocus(uiStore.lastPointerDownType)) {
      clearSuppressSearchFocus()
      suppressSearchFocus.value = true
      suppressFocusFrame = requestAnimationFrame(() => {
        suppressFocusFrame = requestAnimationFrame(() => {
          suppressFocusFrame = 0
          suppressSearchFocus.value = false
        })
      })
    } else {
      clearSuppressSearchFocus()
    }

    emit('beforeShow')
  } else if (isMounted.value) {
    clearSuppressSearchFocus()
    emit('beforeHide', { restoreFocus: !isFocusLeaving })
  }
}, { flush: 'sync' })

// Moves a scroll-snap sheet to its full snap point (its host scrolls to the end)
function scrollSheetToFull(el: HTMLElement) {
  const host = el.parentElement
  if (!isPickerActive.value || !el.isConnected || !host) {
    return
  }

  if (host.scrollHeight - host.clientHeight - host.scrollTop > 1) {
    host.scrollTo({ top: host.scrollHeight, behavior: 'instant' })
  }
}

// Focusing the search of a sheet at its half snap point would put the field under the virtual keyboard.
// Chrome on Android then pans the visual viewport to reveal it, while @ui-sdk lifts the sheet by the keyboard
// inset, which changes with every pan: the two fight and the sheet jumps. Expanding the sheet when the search
// gets focus, before the keyboard opens, keeps the field above the keyboard, so nothing pans.
function expandSheetOnSearchFocus(ev: FocusEvent) {
  // Only a touch keyboard covers the sheet; a desktop autofocus on open must not cut the opening spring short.
  // A synthetic focusin (`expandSheetOnShortViewport`) leaves the growing to @ui-sdk's spring.
  if (!ev.isTrusted || !isTouchPrimary(uiStore.lastPointerDownType)) {
    return
  }

  const target = ev.target as HTMLElement | null
  const el = getSheetEl()

  if (!el || !target?.matches('input, textarea') || !el.contains(target)) {
    return
  }

  scrollSheetToFull(el)
}

// Listens only while this sheet is open, not once per Selector on the page
useEventListener(
  () => (import.meta.client && isPickerActive.value && useSheet.value ? document : undefined),
  'focusin',
  expandSheetOnSearchFocus,
  { capture: true },
)

// A sheet on a touch device pins the page while it's open: see `useFixedBodyLock`. Decided once per opening (as
// the presentation is), so a mouse click on a hybrid device can't unlock the page mid-session.
const isPagePinned = ref(false)

watch(isOpen, isActive => {
  isPagePinned.value = isActive && useSheet.value && isTouchPrimary(uiStore.lastPointerDownType)
}, { flush: 'sync' })

useFixedBodyLock(isPagePinned)

function expandSheetOnShortViewport() {
  if (!useSheet.value || !import.meta.client) {
    return
  }

  const viewportHeight = window.visualViewport?.height ?? window.innerHeight
  if (viewportHeight > 560) {
    return
  }

  // A short viewport makes the half snap point too small to use, so the sheet goes to the full one. @ui-sdk fixes
  // a listbox sheet's snap points at [0.5, 1] and has no initial snap point, but it grows the sheet when a field in
  // it gets focus, retargeting the opening spring from where it is. A synthetic `focusin` on the search (no real
  // focus, so no keyboard) asks for that while the sheet is still opening: one motion to full, instead of opening
  // at half and then snapping to full after the spring has settled.
  let attempts = 0
  const waitForSheetDriver = () => {
    if (!isPickerActive.value) {
      return
    }

    const el = getSheetEl()
    if (!el) {
      return
    }

    if (!el.dataset.driver && attempts < 20) {
      attempts += 1
      requestAnimationFrame(waitForSheetDriver)

      return
    }

    const input = el.querySelector('[data-slot="combobox-input"]')

    if (input) {
      // @ui-sdk listens on the sheet itself; nothing past it may see a focus that never happened
      const stopAtSheet = (ev: Event) => ev.stopPropagation()

      el.addEventListener('focusin', stopAtSheet)
      input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
      el.removeEventListener('focusin', stopAtSheet)
    }

    // Fallback: once every motion has settled, make sure the sheet ended up full
    whenSheetStill(el, () => scrollSheetToFull(el))
  }

  requestAnimationFrame(waitForSheetDriver)
}

// Runs `fnc` once the sheet has no running motion (the scroll timeline that follows the host's scroll aside), or
// after a second at most: an infinite or stuck animation (one from the consumer's own CSS) must not hold it forever
function whenSheetStill(el: HTMLElement, fnc: () => void, deadline = performance.now() + 1000) {
  requestAnimationFrame(() => {
    if (!isPickerActive.value || !el.isConnected) {
      return
    }

    const isMoving = el.getAnimations()
      .some(anim => anim.playState === 'running' && !(anim.timeline && 'source' in anim.timeline))

    if (isMoving && performance.now() < deadline) {
      whenSheetStill(el, fnc, deadline)

      return
    }

    fnc()
  })
}

function handleOpenChangeComplete(isOpen: boolean) {
  contentEl.value = (isOpen && document.getElementById(contentId)) || undefined

  if (isOpen) {
    emit('show')

    return
  }

  emit('hide')

  if (props.clearOptionsOnMenuHide && props.loadData?.fnc) {
    options.value = []
  }
}

function handleItemSelection(item: any) {
  if (!props.multi) {
    isPickerActive.value = false
  }

  props.emits('select:item', item)
}

// The side the popup took after collision handling: the field joins its border on that side
function syncPlacementFromContent() {
  if (!import.meta.client) {
    return
  }

  const el = contentEl.value ?? document.getElementById(contentId) ?? undefined
  if (el && el !== contentEl.value) {
    contentEl.value = el
  }

  const side = el?.dataset.side

  if (side && side !== placement.value?.split('-')[0]) {
    placement.value = `${side}-${requestedPlacement.value.align}` as PopupPlacement
  }
}

watch(isOpen, isActive => {
  if (!isActive) {
    return
  }

  nextTick(() => {
    syncPlacementFromContent()
    requestAnimationFrame(syncPlacementFromContent)
    expandSheetOnShortViewport()
  })
}, { flush: 'post' })

watch(contentEl, () => {
  syncPlacementFromContent()
}, { immediate: true, flush: 'post' })

useMutationObserver(contentEl, syncPlacementFromContent, {
  attributes: true,
  attributeFilter: ['data-side'],
})

function handleHeightChange(height: number) {
  const listDom = listEl.value?.element
  const menuDom = listDom?.parentElement

  // Skip measurement while the popover/sheet is hidden (display: none), when
  // headers and search chrome report 0px and would produce a bogus initial height
  // that jumps mid-animation once laid out.
  if (!menuDom || menuDom.offsetWidth === 0) {
    return
  }

  const contentDom = listDom?.querySelector<HTMLElement>('[data-slot="virtual-scroller"]')
    ?? listDom?.querySelector<HTMLElement>('[data-slot="no-data"]')
    ?? listDom?.querySelector<HTMLElement>('[data-slot="content"]')
  const nonContentEls = Array.from(listDom?.children ?? [])
    .filter(el =>
      el !== contentDom
      && !el.contains(contentDom ?? null)
      && !el.classList.contains('sr-only')
      && getComputedStyle(el).display !== 'none',
    ) as HTMLElement[]

  const extraMenuEls = Array.from(menuDom.children)
    .filter(el =>
      el !== listDom
      && !el.classList.contains('sr-only')
      && getComputedStyle(el).display !== 'none',
    ) as HTMLElement[]

  const nonContentHeight = [...nonContentEls, ...extraMenuEls].reduce((agg, el) => {
    const { total } = getElementSize(el)

    return agg + total.height
  }, 0)

  const listChrome = listDom
    ? getElementSize(listDom, { includeMargin: false, includeBorder: true, includePadding: true }).extra.vertical
    : 0
  const menuChrome = menuDom
    ? getElementSize(menuDom, { includeMargin: false, includeBorder: true, includePadding: true }).extra.vertical
    : 2

  contentHeight.value = Math.ceil(height + nonContentHeight + listChrome + menuChrome)
}

const contentStyle = computed(() => {
  return {
    // Without rows the empty listbox grows into any previous explicit height. Let the empty state size itself.
    ...(!useSheet.value && rows.value.length && contentHeight.value ? { height: `${contentHeight.value}px` } : {}),
    ...(props.menuProps?.maxHeight ? { '--selector-menu-max-height': props.menuProps.maxHeight } : {}),
  }
})

const contentProps = computed(() => ({
  'id': contentId,
  'tabindex': '-1',
  'anchor': props.referenceEl ?? null,
  'side': requestedPlacement.value.side,
  'align': requestedPlacement.value.align,
  'sideOffset': props.menuProps?.offset ?? (isWidthMatched.value ? 0 : 8),
  'class': [
    'selector-menu flex flex-col overflow-hidden rounded-custom border-line bg-surface p-0 shadow-lg shadow-black/10 outline-none',
    {
      'border': !props.noBorder || !isWidthMatched.value || useSheet.value,
      'is-menu-width-matched w-(--anchor-width)': isWidthMatched.value && !useSheet.value,
      'is-no-search': props.noSearch,
      'w-full sm:max-w-xl sm:mx-auto rounded-t-xl rounded-b-none': useSheet.value,
    },
    props.menuProps?.class,
  ],
  'style': contentStyle.value,
  'data-onboarding': 'selector-menu',
  'data-cy': 'drop-down-list',
}))

// Stable between renders: a VDOM parent re-render would otherwise pass new objects, and the List's watchers on them
// would run (and write back) on every render
const searchConfig = computed(() => ({ ...listProps.value.searchConfig, enabled: !props.noSearch }))
const selectionConfig = computed(() => ({
  ...listProps.value.selectionConfig,
  enabled: true,
  emitKey: props.emitKey,
  multi: props.multi,
}))

function itemToLabel(value: string) {
  return rowById.value[value]?.label ?? ''
}
</script>

<template>
  <SelectorCombobox
    v-if="isMounted"
    :content-props
    :controller
    :items
    :filter="false"
    :multiple="!!multi"
    :value="comboValue"
    :item-to-label
    :query="noSearch ? '' : query"
    :open="isComboboxOpen"
    :auto-highlight
    :dismissible="!menuProps?.persistent"
    :presentation="useSheet ? 'sheet' : 'popover'"
    loop
    keep-query
    @value-change="handleValueChange"
    @query-change="handleQueryChange"
    @open-change="handleOpenChange"
    @open-change-complete="handleOpenChangeComplete"
    @highlight="handleHighlight"
  >
    <!-- Sheet header: drag handle, field title, and explicit close button -->
    <div
      v-if="useSheet"
      data-slot="sheet-header"
      class="selector-sheet-header -order-1 shrink-0 border-b border-line-soft px-3 pt-2 pb-2"
    >
      <div
        class="mx-auto mb-1.5 h-1 w-9 rounded-full bg-line"
        aria-hidden="true"
      />
      <div class="flex items-center justify-between gap-2">
        <span class="truncate text-sm font-semibold text-ink">
          {{ typeof label === 'string' && label ? label : $t('general.select') }}
        </span>
        <Btn
          size="sm"
          icon="i-lucide:x"
          round
          data-cy="selector-sheet-close"
          :aria-label="$t('general.close')"
          @click="isPickerActive = false"
        />
      </div>
    </div>

    <List
      ref="listEl"
      v-bind="listProps"
      v-model:selection="model"
      v-model:search="search"
      v-model:added-items="addedItems"
      v-model:items="options"
      :list-id
      :aria-label="typeof label === 'string' ? label : undefined"
      :loading="isLoading"
      :load-data
      :item-key="optionKey"
      :item-label="optionLabel"
      :search-config
      :selection-config
      :no-filter
      :no-sort
      :clearable
      class="min-h-0 flex-1"
      @change:content-size="handleHeightChange($event.height)"
      @select:item="handleItemSelection"
      @unselect:item="emits('unselect:item', $event)"
      @add:item="emits('add:item', $event)"
      @remove:item="emits('remove:item', $event)"
    >
      <!-- Above -->
      <template #above>
        <slot name="above" />
      </template>

      <!-- Search: above the field, it sits next to it, at the bottom -->
      <template #search>
        <SelectorSearch
          :no-search
          :suppress-auto-focus="suppressSearchFocus"
          :input-props="{
            ...(noSearch && typeof label === 'string' && { 'aria-label': label }),
            ...listProps.searchConfig?.inputProps?.inputProps,
          }"
          :class="{ 'order-last': isPlacedAbove }"
          @allow-focus="clearSuppressSearchFocus"
          @keydown="handleSearchKeydown"
        />
      </template>

      <!-- Content -->
      <template #content="{ scrollerConfig }">
        <ComboboxList
          :aria-label="typeof label === 'string' ? label : undefined"
          class="flex min-h-0 flex-1 flex-col"
        >
          <ListContent
            :scroller-config
            :disabled-fnc="listProps.disabledFnc"
            :dense="listProps.dense"
            @change:content-size="handleHeightChange($event.height)"
          >
            <template #item="{ row, index, isNew, isAdded }">
              <slot
                name="option"
                :item="row"
                :index
                :is-new
                :is-added
              />
            </template>

            <template #item-group="{ row, index }">
              <slot
                name="option-group"
                :item="row"
                :index
              />
            </template>
          </ListContent>
        </ComboboxList>
      </template>

      <!-- Below -->
      <template #below>
        <slot name="below" />
      </template>
    </List>
  </SelectorCombobox>
</template>

<style lang="scss">
.selector-menu {
  --selector-menu-max-height: min(50dvh, calc(var(--visual-viewport-height, 100dvh) - 1rem));

  max-height: var(--selector-menu-max-height);
  overscroll-behavior: contain;
}

/*
 * Closing, ui-sdk keeps the popup until every animation in its subtree has finished. A pick changes the pressed
 * row's colours, and the popup going inert drops its hover, so the rows' 100-150ms colour transitions held the menu
 * on screen after the value had already changed. The rows' transitions are not the menu's exit animation: they stop
 * when it starts, and the popup's own transitions still play.
 */
.selector-menu[data-ending-style] *,
.selector-menu[data-ending-style] *::before,
.selector-menu[data-ending-style] *::after {
  transition: none !important;
  animation: none !important;
}

.selector-menu:not([data-presentation='sheet']) {
  max-width: min(
    var(--available-width, calc(var(--visual-viewport-width, 100dvw) - 1rem)),
    calc(var(--visual-viewport-width, 100dvw) - 1rem)
  );
}

/* A Selector's popover as wide as its field joins it seamlessly: flatten the meeting edge */
.selector-menu.is-menu-width-matched[data-side='top'] {
  border-bottom-left-radius: 0;
  border-bottom-right-radius: 0;
  border-bottom-width: 0;
  border-color: color-mix(in srgb, var(--color-primary-ink) 50%, transparent);
}

.selector-menu.is-menu-width-matched[data-side='bottom'] {
  border-top-left-radius: 0;
  border-top-right-radius: 0;
  border-top-width: 0;
  border-color: color-mix(in srgb, var(--color-primary-ink) 50%, transparent);
}

/*
 * ui-sdk rounds the popup's `left` to a whole pixel but keeps the field's fractional width, so next to a field at a
 * fractional position the two borders could be drawn a pixel apart. This is ui-sdk's own `left`, kept 8px
 * inside the viewport (its default `collisionPadding`), without the rounding. Only while the popup is anchored
 * natively (ui-sdk sets `position-anchor`): `anchor()` resolves to nothing otherwise.
 */
.selector-menu.is-menu-width-matched[style*='position-anchor']:is([data-side='top'], [data-side='bottom']) {
  left: min(
    max(anchor(left), min(8px, anchor(right))),
    max(100% - var(--anchor-width) - 8px, anchor(left) - var(--anchor-width))
  ) !important;
}

.selector-menu[data-presentation='sheet'] {
  // Let @ui-sdk resolve its native [0.5, 1] snap points against the sheet's natural content
  // height capped to the visual viewport: short lists stay compact (single snap point at content
  // height), while tall lists open at 50% and expand smoothly to full viewport height on drag-up
  // without mutating `height` inside the scroll-snap container.
  --selector-menu-max-height: calc(var(--visual-viewport-height, 100dvh) - 1rem);

  border-bottom-width: 0;
  padding-bottom: env(safe-area-inset-bottom, 0px);

  // Once the sheet is expanded and the list scrolls natively, keep fast list scrolling from
  // chaining out and accidentally collapsing/dismissing the sheet (the header/handle still
  // collapses and closes the sheet cleanly).
  .list-content {
    overscroll-behavior-y: contain !important;
  }

  // @ui-sdk teleports ComboboxInput into [data-slot="combobox-header"] in sheet presentation,
  // leaving the original List [data-slot="search"] shell empty.
  [data-slot='search'] {
    display: none;
  }

  &.is-no-search [data-slot='combobox-header'] {
    display: none;
  }

  &:not(.is-no-search) [data-slot='combobox-header'] {
    flex-shrink: 0;
    padding: 0.5rem 0.75rem 0.25rem;
  }

  &:not(.is-no-search) [data-slot='combobox-header'] [data-slot='combobox-input'] {
    width: 100%;
    height: 2.25rem;
    padding: 0 0.75rem;
    border-radius: var(--radius-custom);
    border: 1px solid var(--color-field-border);
    background-color: var(--color-surface-muted);
    font-size: 0.875rem;
    color: var(--color-ink);
    outline: none;
    transition:
      border-color 150ms ease,
      box-shadow 150ms ease,
      background-color 150ms ease;
  }

  &:not(.is-no-search) [data-slot='combobox-header'] [data-slot='combobox-input']:focus {
    border-color: var(--color-primary);
    background-color: var(--color-surface);
    box-shadow: 0 0 0 3px var(--color-focus-halo);
  }
}
</style>
