<script setup lang="ts" vapor>
// The Selector's menu: ui-sdk's Combobox (popup, keyboard, highlight, ARIA) around the List, which keeps the data
// (loading, search, groups, sorting, adding), the rows' content and the slots. The combobox mounts on the first open,
// so a closed Selector renders no VDOM
import { createTypeahead, isTypeaheadKey } from '@ui-sdk/core'
import { ComboboxList, createComboboxController } from '@ui-sdk/vue/combobox'
import type { PopupPlacement } from '../../composables/usePopupPosition'

// Types
import type { IListItem } from '../List/types/list-item.type'
import type { IListProps } from '../List/types/list-props.type'
import type { IMenuProxyExpose } from '../MenuProxy/types/menu-proxy-props.type'
import type { ISelectorProps } from './types/selector-props.type'
import type { ISelectorEmits } from './types/selector-emits.type'

// Functions
import { cn } from '../../theme/tv'
import { getElementSize } from '#layers/utilities/app/functions/get-element-size'
import { LIST_COMBOBOX_KEY } from '../List/composables/useListCombobox'
import SelectorCombobox from './SelectorCombobox.vue'
import { isListItemSelected } from '../List/functions/helpers/is-list-item-selected'

// Constants
import { $bp } from '../../constants/breakpoints'

// Store
import { useSelectorStore } from './stores/selector.store'

type IProps = Pick<
  ISelectorProps,
  | 'listProps' | 'menuProps' | 'label' | 'noMenuMatchWidth' | 'optionKey'
  | 'optionLabel' | 'emitKey' | 'noFilter' | 'noSort' | 'clearable' | 'multi'
  | 'loadData' | 'clearOptionsOnMenuHide' | 'noSearch'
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
  menuEl,
  addedItems,
  isPickerActive,
  search,
  options,
  isLoading,
} = useSelectorStore()

// Layout
const contentHeight = ref<number>()
const listEl = useTemplateRef('listEl')
const contentEl = shallowRef<HTMLElement>()
const placement = defineModel<PopupPlacement>('placement')
const isMobile = $bp.smaller('sm')
const contentId = `${props.listId}-menu`

// Mounted on the first open, kept after
const isMounted = ref(false)
watch(isPickerActive, isActive => {
  if (isActive) {
    isMounted.value = true
  }
}, { immediate: true })

const isPlacedAbove = computed(() => !!placement.value?.startsWith('top'))

const requestedPlacement = computed(() => {
  const [side = 'bottom', align = 'start'] = (props.menuProps?.placement ?? 'bottom').split('-')

  return { side: side as 'top' | 'bottom' | 'left' | 'right', align: align as 'start' | 'center' | 'end' }
})

const isWidthMatched = computed(() => !props.noMenuMatchWidth)

const listProps = computed(() => {
  const own = props.listProps ?? {}

  return {
    ...own,
    ...(props.emitKey ? { selectionConfig: { emitKey: true } } : {}),
    ...(props.noFilter ? { searchConfig: { enabled: false } } : {}),
    ...(props.noSort ? { sortingConfig: { enabled: false } } : {}),
    // The rows keep a gap on the side away from the field
    ui: { ...own.ui, content: cn(isPlacedAbove.value ? 'pt-2' : 'pb-2', own.ui?.content) },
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
  if (row) {
    listStore.value?.handleSelect(row)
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
  // The single selected option pressed again: the combobox reports no change, the List may still clear it
  onRowPress: row => {
    if (!props.multi && isSelected(row)) {
      choose(row)
    }
  },
})

const controller = createComboboxController<string, boolean>()

function handleQueryChange(text: string, details: { reason: string, cancel: () => void }) {
  // The query is the search: the combobox's own requests (the picked label) are refused
  if (details.reason !== 'input-change' || props.noSearch) {
    details.cancel()

    return
  }

  search.value = text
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

function handleOpenChange(next: boolean, details: { reason: string, event?: Event, cancel: () => void }) {
  details.cancel()

  // A pick closes the single Selector through the List's `select:item`
  if (details.reason === 'item-press') {
    return
  }

  // The field opens and closes the menu itself
  if (!next && details.reason === 'outside-press' && isFieldPart(details.event?.target)) {
    return
  }

  isFocusLeaving = !next && details.reason === 'focus-out'
  isPickerActive.value = next
  isFocusLeaving = false
}

let isFocusLeaving = false

// Open and close: the Selector's events
watch(isPickerActive, isActive => {
  if (isActive) {
    emit('beforeShow')
  } else if (isMounted.value) {
    emit('beforeHide', { restoreFocus: !isFocusLeaving })
  }
}, { flush: 'sync' })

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

useMutationObserver(contentEl, () => {
  const side = contentEl.value?.dataset.side

  if (side && side !== placement.value?.split('-')[0]) {
    placement.value = `${side}-${requestedPlacement.value.align}` as PopupPlacement
  }
}, { attributes: true, attributeFilter: ['data-side'] })

function handleHeightChange(height: number) {
  const listDom = listEl.value?.element
  const contentDom = listDom?.querySelector<HTMLElement>('[data-slot="content"]')
  // The scroller reports its inner content size without the viewport padding.
  const contentPadding = contentDom ? getElementSize(contentDom).padding.vertical : 0
  const nonContentEls = Array.from(listDom?.children ?? [])
    .filter(el => el !== contentDom) as HTMLElement[]

  const nonContentHeight = nonContentEls.reduce((agg, el) => {
    const { total } = getElementSize(el)

    return agg + total.height
  }, 0)

  contentHeight.value = Math.ceil(height + contentPadding + nonContentHeight + 2)
}

const contentStyle = computed(() => {
  return {
    ...(contentHeight.value ? { height: `${contentHeight.value}px` } : {}),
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
    'selector-menu flex flex-col overflow-hidden rounded-custom border border-line bg-surface shadow-lg outline-none',
    { 'is-menu-width-matched w-(--anchor-width)': isWidthMatched.value },
    props.menuProps?.class,
  ],
  'style': contentStyle.value,
  'data-onboarding': 'selector-menu',
  'data-cy': 'drop-down-list',
}))

// The Selector reads the menu's state through the MenuProxy's shape
menuEl.value = {
  isOpen: computed(() => isPickerActive.value),
  show: () => isPickerActive.value = true,
  hide: () => isPickerActive.value = false,
  toggle: () => isPickerActive.value = !isPickerActive.value,
  recomputePosition: () => {},
  getFloatingEl: () => contentEl.value,
} satisfies IMenuProxyExpose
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
    :item-to-label="(value: string) => rowById[value]?.label ?? ''"
    :query="noSearch ? '' : (search ?? '')"
    :open="isPickerActive"
    :auto-highlight="search ? true : 'selected'"
    :dismissible="!menuProps?.persistent"
    :presentation="isMobile ? 'sheet' : 'popover'"
    loop
    keep-query
    @value-change="handleValueChange"
    @query-change="handleQueryChange"
    @open-change="handleOpenChange"
    @open-change-complete="handleOpenChangeComplete"
    @highlight="handleHighlight"
  >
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
      :search-config="{ ...listProps.searchConfig, enabled: !noSearch }"
      :selection-config="{ ...listProps.selectionConfig, enabled: true, emitKey, multi }"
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
          :input-props="listProps.searchConfig?.inputProps?.inputProps"
          :class="{ 'order-last': isPlacedAbove }"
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
            <template #item="{ row, index, isAdded }">
              <slot
                name="option"
                :item="row"
                :index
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

@media (max-width: 639px) {
  .selector-menu {
    --selector-menu-max-height: min(70dvh, calc(var(--visual-viewport-height, 100dvh) - 1rem));
  }
}
</style>
