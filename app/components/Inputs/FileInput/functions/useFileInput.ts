import { useInputValidationUtils } from '../../functions/useInputValidationUtils'

// Types
import type { ShallowRef } from 'vue'
import type { IFileInputProps } from '../types/file-input-props.type'
import type { IFileInputEmits } from '../types/file-input-emits.type'

function matchesAccept(file: File, accept?: string): boolean {
  const tokens = accept
    ?.split(',')
    .map(token => token.trim().toLowerCase())
    .filter(Boolean)

  if (!tokens?.length) {
    return true
  }

  const fileName = file.name.toLowerCase()
  const fileType = (file.type || '').toLowerCase()

  return tokens.some(token => {
    if (token === '*' || token === '*/*') {
      return true
    }

    if (token.startsWith('.')) {
      return fileName.endsWith(token)
    }

    if (token.endsWith('/*')) {
      return fileType.startsWith(token.slice(0, -1))
    }

    return fileType === token
  })
}

export function useFileInput(payload: {
  model: Ref<IFileInputProps['modelValue']>
  props: IFileInputProps
  emit: IFileInputEmits
}) {
  const { model, props, emit } = payload
  const { validationResult } = useInputValidationUtils(props, { includeChildren: true })

  // Layout
  const fileFieldEl = ref<{
    element: HTMLDivElement | undefined
    controlElement: HTMLElement | undefined
  }>()
  // The field's own file input (in the page, so a file can be set on it, like on any file input)
  const fileInputEl = shallowRef<HTMLInputElement>()

  // File dialog
  const { open, onChange, reset } = useFileDialog({
    accept: props.accept || '*',
    multiple: !!props.multi,
    // (VueUse types the input as always mounted; it reads the ref only when the dialog opens)
    input: fileInputEl as ShallowRef<HTMLInputElement>,
  })

  // A readonly or disabled input rejects drags, so neither the drop nor the
  // drag-over state happens. `preventDefaultForUnhandled` keeps the browser
  // from opening the rejected file instead. This `checkValidity` replaces
  // VueUse's own `dataTypes`/`multiple` checks, so those belong here too.
  const isEditable = () => !props.readonly && !props.disabled

  const touched = ref(false)
  const controlAttrs = computed(() => ({
    'role': 'group',
    'aria-label': toValue(props.label) || $t('file.add'),
    'aria-keyshortcuts': isEditable() ? 'Enter Space' : undefined,
  }))

  // Validation focuses the visible field. Only explicit activation opens the picker.
  function getInputElement() {
    return fileFieldEl.value?.controlElement
  }

  function focus() {
    getInputElement()?.focus()
  }

  function handleFocus() {
    touched.value ||= isEditable()
    emit('focus')
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.target !== getInputElement() || !isEditable() || (event.key !== 'Enter' && event.key !== ' ')) {
      return
    }

    event.preventDefault()
    event.stopPropagation()
    openFileDialog()
  }

  function clear(restoreFocus = false) {
    model.value = []
    reset()
    emit('clear')
    if (restoreFocus) {
      focus()
    }
  }

  function openFileDialog() {
    if (!isEditable()) {
      return
    }

    touched.value = true
    open({
      accept: props.accept || '*',
      multiple: !!props.multi,
    })
  }

  const dropZone = useDropZone(
    () => fileFieldEl.value?.element,
    {
      onDrop: handleAddFile,
      checkValidity: isEditable,
      preventDefaultForUnhandled: true,
    },
  )

  // Safari still reports rejected drags as over the zone.
  const isOverDropZone = computed(() => {
    return dropZone.isOverDropZone.value && isEditable()
  })

  function handleAddFile(files: FileList | File[] | null) {
    if (!files || !isEditable()) {
      return
    }

    // Filter against `accept` (for drag-and-drop as well as file picker) and keep
    // only the first file in single-file mode.
    const matching = Array.from(files).filter(file => matchesAccept(file, props.accept))
    const accepted = props.multi ? matching : matching.slice(0, 1)

    if (!accepted.length) {
      reset()

      return
    }

    touched.value = true
    const filesArray = accepted.map(file => new FileModel({ file }))

    if (props.multi) {
      model.value = [...(model.value || []), ...filesArray]
    } else {
      model.value = filesArray
    }

    emit('filesAdded', filesArray)

    reset()
  }

  function handleRemoveFile(idx: number | string) {
    if (!model.value) {
      return
    }

    touched.value = true
    emit('filesRemoved', [model.value[Number(idx)]])
    model.value = model.value.toSpliced(idx, 1)
  }

  onChange(handleAddFile)

  return {
    controlAttrs,
    validationResult,
    focus,
    blur: () => getInputElement()?.blur(),
    clear,
    getInputElement,
    isTouched: () => touched.value,
    handleFocus,
    handleKeydown,
    fileFieldEl,
    fileInputEl,
    model,
    isOverDropZone,
    handleAddFile,
    handleRemoveFile,
    openFileDialog,
  }
}
