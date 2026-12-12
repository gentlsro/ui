/** Shared by editable fields with a native input or textarea. */
export type IInputExpose = {
  isTouched: () => boolean
  focus: (alignCursor?: boolean, preventScroll?: boolean) => void
  select: () => void
  blur: () => void
  clear: (shouldFocusAfterClear?: boolean) => void
  getInputElement: () => HTMLInputElement | HTMLTextAreaElement | undefined
}

export type IInputEmits = {
  (event: 'focus'): void
  (event: 'blur', value: FocusEvent): void
  (event: 'clear'): void
}
