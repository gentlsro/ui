// Types
import type { IFileInputProps } from '../types/file-input-props.type'
import type { IFileInputEmits } from '../types/file-input-emits.type'

export function useFileInput(payload: {
  model: Ref<IFileInputProps['modelValue']>
  props: IFileInputProps
  emit: IFileInputEmits
}) {
  const { model, props, emit } = payload

  // Layout
  const fileFieldEl = ref<{
    element: HTMLDivElement | undefined
    controlElement: HTMLElement | undefined
  }>()

  // File dialog
  const { open, onChange, reset } = useFileDialog({
    accept: props.accept,
    multiple: props.multi,
  })

  // A readonly or disabled input rejects drags, so neither the drop nor the
  // drag-over state happens. `preventDefaultForUnhandled` keeps the browser
  // from opening the rejected file instead. This `checkValidity` replaces
  // VueUse's own `dataTypes`/`multiple` checks, so those belong here too.
  const isEditable = () => !props.readonly && !props.disabled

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
    if (!files) {
      return
    }

    // A single-mode input keeps only the first file, also from a drop of
    // several; the custom `checkValidity` bypasses VueUse's `multiple` check.
    const accepted = props.multi ? Array.from(files) : Array.from(files).slice(0, 1)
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

    emit('filesRemoved', [model.value[Number(idx)]])
    model.value = model.value.toSpliced(idx, 1)
  }

  onChange(handleAddFile)

  return {
    fileFieldEl,
    model,
    isOverDropZone,
    handleAddFile,
    handleRemoveFile,
    openFileDialog: open,
  }
}
