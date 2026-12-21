/**
 * The picker icon in the append row of the date and time inputs: muted, smaller in the small sizes. Merge it with
 * `cn` when an input needs more
 */
export const PICKER_ICON_CLASS = 'size-6 shrink-0 cursor-pointer text-muted group-data-[size=sm]/wrapper:size-4 group-data-[size=xs]/wrapper:size-3.5'

/**
 * Focuses a picker input without running its focus handler. That handler opens the picker (and closes every other
 * menu), so focus that comes back from the picker, or moves the caret while it stays open, has to skip it. The input
 * then marks itself focused through `onFocused`, as the handler would have
 */
export function focusWithoutOpening(input: HTMLElement | null | undefined, onFocused?: () => void) {
  if (!input) {
    return
  }

  input.addEventListener('focus', event => event.stopImmediatePropagation(), { capture: true, once: true })
  input.focus({ preventScroll: true })
  onFocused?.()
}

/**
 * Keyboard access to a calendar picker, as in the APG date picker combobox: Alt + ArrowDown (or ArrowDown while the
 * picker is open) moves the focus into the calendar; Escape or a pick there closes the picker and the focus comes
 * back to the input. Bind `handleKeydown` before the input's own keydown handler, `handleBeforeHide` to the
 * picker's `before-hide`, and put `data-picker-for` (the `pickerId`) on the picker
 */
export function usePickerKeyboard(options: {
  isOpen: () => boolean
  /** May load the picker first: resolves with `false` when it was dismissed meanwhile */
  open: () => void | Promise<boolean>
  focusCalendar: () => void
  /** The `data-picker-for` value the picker's floating element carries (the input's id) */
  pickerId: () => string
  getInput: () => HTMLElement | null | undefined
  onFocused: () => void
}) {
  function handleKeydown(event: KeyboardEvent) {
    if (event.key !== 'ArrowDown' || !(event.altKey || options.isOpen()) || event.isComposing) {
      return false
    }

    event.preventDefault()

    void openCalendar()

    return true
  }

  async function openCalendar() {
    if (await options.open() === false) {
      return
    }

    // The picker renders its calendar in the next flush
    await nextTick()
    options.focusCalendar()
  }

  // Before the picker leaves: focus inside it would drop to the page, so it goes back to the input. Read from the
  // DOM: the picker's component refs are already gone while it leaves. The refocus waits for a task, because an
  // Escape that closed the picker still bubbles to the global handler that blurs the focused input
  function handleBeforeHide() {
    const picker = document.activeElement?.closest('[data-picker-for]')

    if (picker?.getAttribute('data-picker-for') === options.pickerId()) {
      setTimeout(() => focusWithoutOpening(options.getInput(), options.onFocused))
    }
  }

  return { handleKeydown, handleBeforeHide }
}
