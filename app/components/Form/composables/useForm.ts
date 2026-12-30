// Types
import type { IFormProps } from '../types/form-props.type'

// Functions
import { useFormStore } from '../stores/form.store'
import { formHasKeyboardShortcuts } from '../functions/form-has-keyboard-shortcuts'

type IShortcutControl = 'edit' | 'cancel'

type IShortcutForm = {
  formEl: HTMLFormElement
  canUseControl: (control: IShortcutControl) => boolean
}

// Popup layers (Dialog, Menu and native ones): with the focus in one, only a
// form inside that layer takes E
const LAYER_SELECTOR = '.floating-element, .floating-overlay, dialog, [popover], [role="dialog"], [role="alertdialog"]'

// Browser-only: mounted forms in mount order, so that E and Ctrl/Cmd+E reach one
// form instead of every form on the page
const shortcutForms: IShortcutForm[] = []

// A form cached by KeepAlive is detached, one hidden by `v-show` or in a
// closed `<dialog>` is not rendered, and one in a closed Drawer is `visibility: hidden`
function isFormShown(formEl: HTMLFormElement) {
  return formEl.isConnected && (formEl.checkVisibility?.({ visibilityProperty: true }) ?? true)
}

/**
 * Whether E (the edit button) or Ctrl/Cmd+E (the cancel button) belongs to this
 * form: the focus is in it (the innermost form around the focus), or the focus is
 * in no form and this is the last mounted form that is shown and whose button
 * can act now (cancel while editing, an enabled edit while not editing), inside
 * the popup layer holding the focus when there is one
 */
function ownsShortcut(formEl: HTMLFormElement, control: IShortcutControl) {
  const active = document.activeElement
  const holder = active?.closest('form')

  if (holder) {
    return holder === formEl
  }

  const layer = active?.closest(LAYER_SELECTOR)
  const owner = shortcutForms
    .filter(form => {
      return form.canUseControl(control)
        && isFormShown(form.formEl)
        && (!layer || layer.contains(form.formEl))
    })
    .at(-1)

  return owner?.formEl === formEl
}

export function useForm(props: IFormProps) {
  const uiStore = useUIStore()
  const { activeElement, uiState } = storeToRefs(uiStore)
  const {
    formEl,
    isEditing,
    confirmationEl,
    isSubmitPrevented,
    emits,
    handleSubmit,
    cancel,
  } = useFormStore()

  // Layout
  const preventSubmitOnEnter = toRef(props, 'preventSubmitOnEnter')
  const noShortcuts = toRef(props, 'noShortcuts')
  const noEnter = toRef(props, 'noEnter')

  function handleEnter(ev: KeyboardEvent) {
    const isCtrlKey = ev.ctrlKey || ev.metaKey
    const isInput = activeElement.value?.tagName === 'INPUT'
    const hasCustomEnterHandler = activeElement.value?.classList.contains('custom-enter')

    const isInputWithCustomEnterHandler = isInput && hasCustomEnterHandler

    if (noEnter.value) {
      isSubmitPrevented.value = true

      return
    }

    if (
      preventSubmitOnEnter.value
      && isInput
      && !isCtrlKey
      && !isInputWithCustomEnterHandler
    ) {
      ev.preventDefault()
    } else if (
      isCtrlKey
      && !props.submitDisabled
      // The key of a form nested in this one saves that form alone
      && (ev.target as HTMLElement).closest('form') === formEl.value
    ) {
      activeElement.value?.blur?.()
      handleSubmit()
    }
  }

  const hasKeyboardShortcuts = computed(() => {
    return formHasKeyboardShortcuts(
      noShortcuts.value,
      !uiState.value.general?.keyboardShortcuts,
    )
  })

  // Keyboard shortcuts
  // Forms without edit controls are always editing (see `Form.vue`)
  function hasEditControls() {
    return !props.noControls && !props.noEditControls && !!props.editControls
  }

  // Whether `FormControls` renders the edit or the cancel button
  function showsControl(control: IShortcutControl) {
    const editControls = props.editControls

    return hasEditControls()
      && props.hasControls !== false
      && (editControls === true || (!!editControls && !!editControls[control]))
  }

  // Whether the shortcut can act now: the cancel button only works while
  // editing, the edit button only while not editing and enabled. A form that
  // shows the button but cannot act must not take the shortcut from one that can
  function canUseControl(control: IShortcutControl) {
    if (!showsControl(control)) {
      return false
    }

    return control === 'cancel'
      ? isEditing.value
      : !isEditing.value && !props.editDisabled
  }

  let shortcutForm: IShortcutForm | undefined

  onMounted(() => {
    if (formEl.value) {
      shortcutForm = { formEl: formEl.value, canUseControl }
      shortcutForms.push(shortcutForm)
    }
  })

  onScopeDispose(() => {
    if (shortcutForm) {
      shortcutForms.splice(shortcutForms.indexOf(shortcutForm), 1)
    }
  })

  onKeyStroke(['e', 'E'], ev => {
    const form = formEl.value

    if (!form || ev.defaultPrevented || ev.altKey) {
      return
    }

    const isControlKey = ev.ctrlKey || ev.metaKey

    if (!hasEditControls()) {
      // Such a form keeps editing, so it stays submittable. Ctrl/Cmd+E still
      // reaches the form holding the focus as a cancel, and it overrides the
      // field's own Ctrl+E (end of line on macOS) only when there is a reset
      if (!isControlKey || document.activeElement?.closest('form') !== form) {
        return
      }

      if (props.reset) {
        ev.preventDefault()
        activeElement.value?.blur?.()
        props.reset()
      }

      confirmationEl.value?.hide()
      emits.value.cancel()

      return
    }

    // E is the edit button's shortcut, Ctrl/Cmd+E the cancel button's
    const control = isControlKey ? 'cancel' : 'edit'

    if (!showsControl(control) || !ownsShortcut(form, control)) {
      return
    }

    // When using CTRL or META, we return back to readonly mode
    if (isControlKey) {
      // Otherwise Ctrl/Cmd+E stays the browser's
      if (isEditing.value) {
        ev.preventDefault()
        activeElement.value?.blur?.()
        cancel()
      }

      return
    }

    // When `e` is pressed, we want to enter the edit mode, but only when the edit button is enabled
    const isFocusedInInput = uiStore.isActiveElementInput()

    if (isFocusedInInput || isEditing.value || props.editDisabled) {
      return
    }

    // The first input takes the focus, so the `e` must not be typed into it
    ev.preventDefault()
    isEditing.value = true
  })

  return {
    hasKeyboardShortcuts,
    handleEnter,
  }
}
