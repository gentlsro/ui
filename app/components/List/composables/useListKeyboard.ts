import { createTypeahead, isTypeaheadKey } from '@ui-sdk/core'

// Store
import { useListStore } from '../stores/list.store'
import { useListCombobox } from './useListCombobox'

// Provide / Inject
import { formSubmitKey } from '../../Form/provide/form.provide'

export type IListKeyboardOptions = {
  /**
   * Tab closes the overlay the List is in (`$hide()`)
   *
   * @default true
   */
  hideOnTab?: boolean

  /**
   * Ctrl/Cmd+Enter also submits the enclosing Form
   *
   * @default true
   */
  submitForm?: boolean
}

/**
 * Changes how the Lists inside a container handle keys: a drawer that is no
 * overlay of its own and applies on Ctrl/Cmd+Enter keeps Tab and that key
 */
export const listKeyboardOptionsKey: InjectionKey<IListKeyboardOptions> = Symbol('__listKeyboardOptions')

/** How far each navigation key moves the highlight; PageUp/PageDown past an end wrap to the other one */
const STEPS: Record<string, number> = {
  ArrowDown: 1,
  ArrowUp: -1,
  PageDown: 5,
  PageUp: -5,
}

/**
 * The List's keyboard, the WAI-ARIA listbox pattern over the highlighted row (`aria-activedescendant`, so the focus
 * stays in the search input or on the listbox): arrows, PageUp/PageDown and (on the listbox) Home/End move it past
 * group headers and disabled rows, wrapping at the ends; Enter (and Space on the listbox) selects it; Ctrl/Cmd+Enter
 * submits; Tab closes the floating element the List is in. Typing on the listbox jumps to the next row whose label
 * starts with the typed text (typeahead); in the search input it filters instead
 */
export function useListKeyboard(config: { onSubmit: () => void }) {
  const { onSubmit } = config

  // Injections
  const formSubmit = inject(formSubmitKey, () => {})
  const keyboardOptions = inject(listKeyboardOptionsKey, {})

  // Store
  const {
    listEl,
    listItems,
    itemFocused,
    itemFocusedIdx,
    isFocusedWithin,
    handleSelect,
    isItemDisabled,
  } = useListStore()

  // Utils
  const typeahead = createTypeahead()
  const combobox = useListCombobox()

  /**
   * After a key press the rows move under a resting pointer: its hover must not take the highlight back right away
   */
  let hoverPausedUntil = 0

  function isSkipped(index: number) {
    const item = listItems.value[index]

    return !item || 'isGroup' in item || isItemDisabled(item)
  }

  /** The first row that can be highlighted from `start`, walking in `direction` and wrapping; -1 when there is none */
  function findRow(start: number, direction: 1 | -1) {
    const count = listItems.value.length

    for (let step = 0; step < count; step++) {
      const index = (((start + step * direction) % count) + count) % count

      if (!isSkipped(index)) {
        return index
      }
    }

    return -1
  }

  function getNextIndex(key: string) {
    const count = listItems.value.length

    if (key === 'Home') {
      return findRow(0, 1)
    }

    if (key === 'End') {
      return findRow(count - 1, -1)
    }

    const step = STEPS[key]!
    let target = itemFocusedIdx.value + step

    if (target > count - 1) {
      target = 0
    } else if (target < 0) {
      target = count - 1
    }

    return findRow(target, step > 0 ? 1 : -1)
  }

  function highlight(index: number) {
    itemFocusedIdx.value = index
    hoverPausedUntil = Date.now() + 50

    if (index < 0) {
      return
    }

    // The first row brings the group headers above it into view, the last one the end of the List
    if (index === findRow(0, 1)) {
      listEl.value?.scrollToTop()
    } else if (index === findRow(listItems.value.length - 1, -1)) {
      listEl.value?.scrollToBottom()
    } else {
      listEl.value?.scrollTo(index, { align: 'auto' })
    }
  }

  function handleMouseEnter(item: any, index: number) {
    if (!('isGroup' in item) && !isItemDisabled(item) && Date.now() > hoverPausedUntil) {
      itemFocusedIdx.value = index
    }
  }

  function handleMouseLeave() {
    itemFocusedIdx.value = -1
  }

  /**
   * Handles a key press inside the List; `force` handles it while the focus is elsewhere (a consumer forwarding the
   * keys of its own input)
   */
  function handleKey(ev: KeyboardEvent, options?: { force?: boolean }) {
    if (!options?.force && !isFocusedWithin.value) {
      return
    }

    const target = ev.target instanceof HTMLElement ? ev.target : null
    const isEditable = !!target?.matches('input, textarea, select, [contenteditable]')
    const isListbox = target?.getAttribute('role') === 'listbox'

    // A control of its own (a button in a row or a slot) keeps Enter and Space
    const isOwnControl = !isListbox && !isEditable
      && !!target?.closest('button, a[href], [role="button"], summary')

    switch (ev.key) {
      case 'Tab':
        // A combobox closes as the focus leaves its input
        if (!combobox && keyboardOptions.hideOnTab !== false) {
          $hide()
        }

        return

      case 'Enter':
        if (ev.ctrlKey || ev.metaKey) {
          ev.preventDefault()
          onSubmit()

          // Inside the `<form>` the key bubbles to the Form's own Ctrl+Enter handler; a teleported List (a menu)
          // reaches its Form only through the injected submit
          if (!target?.closest('form') && keyboardOptions.submitForm !== false) {
            formSubmit()
          }
        } else if (!isOwnControl && !combobox) {
          ev.preventDefault()
          handleSelect(itemFocused.value)
        }

        return
    }

    // In a combobox, it moves the highlight and picks
    if (combobox) {
      return
    }

    if (isListbox && isTypeaheadKey(ev)) {
      // Space continues a query being typed, else it selects
      if (ev.key === ' ' && !typeahead.active()) {
        ev.preventDefault()
        handleSelect(itemFocused.value)

        return
      }

      const labels = listItems.value.map((item, index) => isSkipped(index) ? '' : String(item.label ?? ''))
      const index = typeahead(ev.key, labels, itemFocusedIdx.value)
      ev.preventDefault()

      if (index !== -1) {
        highlight(index)
      }

      return
    }

    // Home and End move the caret in a text field
    const isNavigation = ev.key in STEPS || (!isEditable && (ev.key === 'Home' || ev.key === 'End'))

    if (!isNavigation) {
      return
    }

    ev.preventDefault()
    highlight(listItems.value.length ? getNextIndex(ev.key) : -1)
  }

  return {
    handleMouseEnter,
    handleMouseLeave,
    handleKey,
  }
}
