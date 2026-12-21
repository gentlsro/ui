// Types
import type { IFormProps } from '../types/form-props.type'

// Functions
import { formHasConfirmation } from '../functions/form-has-confirmation'

type IConfig = {
  formProps?: IFormProps
  injectionKey?: string
}

/** The submit confirmation in the form's controls: its code loads on the first `show` */
export type IFormConfirmation = {
  /** Resolves with `false` when it was dismissed, or the form hidden, while it loaded */
  show: () => Promise<boolean>
  hide: (force?: boolean) => void
  focusConfirmButton: () => void
}

export const FORM_ID_KEY = Symbol('__formId')

function createStore(injectionKey?: string) {
  const injectionState = createInjectionState((payload?: IConfig) => {
    const { formProps } = payload ?? {}

    // Store
    const { uiState } = storeToRefs(useUIStore())

    // Layout
    const formEl = ref<HTMLFormElement>()
    const isSubmitPrevented = refAutoReset(false, 50)
    const confirmationEl = shallowRef<IFormConfirmation>()

    const isEditing = initRef({
      propName: 'isEditing',
      props: formProps,
      defaultValue: false,
    }) as Ref<boolean>

    const isLoading = computed(() => formProps?.loading === undefined ? false : formProps.loading)

    const isSubmitDisabled = computed(() => formProps?.submitDisabled === undefined ? false : formProps.submitDisabled)

    const isSubmitConfirmation = computed(() => formProps?.submitConfirmation === undefined ? false : formProps.submitConfirmation)

    const hasConfirmation = computed(() => {
      return formHasConfirmation(
        isSubmitConfirmation.value,
        uiState.value.form?.confirmation.enabled,
      )
    })

    // Errors
    const errors = initRef({
      propName: 'errors',
      props: formProps,
      defaultValue: [],
    }) as Ref<IFormProps['errors']>

    // Methods
    async function handleSubmit(isConfirmed?: boolean, payload?: any) {
      if (!isEditing.value) {
        return
      }

      if (!isConfirmed) {
        blurFocusedInput()

        // We try to show the default confirmation menu
        if (confirmationEl.value && hasConfirmation.value) {
          if (await confirmationEl.value.show()) {
            await nextTick()
            confirmationEl.value?.focusConfirmButton()
          }

          return
        } else if (hasConfirmation.value) {
          // Otherwise, we emit an event
          emits.value.confirmation()

          return
        }
      }

      if (!isLoading.value && !isSubmitDisabled.value && !isSubmitPrevented.value) {
        emits.value.submit?.(payload)
      }
    }

    const throttledSubmit = useThrottleFn(handleSubmit, 500, false, true)

    // Ends editing from the Cancel button or its shortcut. A parent that turns
    // `isEditing` off (for example after a save) keeps the model as it is.
    function cancel() {
      isEditing.value = false
      confirmationEl.value?.hide()
      formProps?.reset?.()
      emits.value.cancel()
    }

    // Emits
    const emits = ref({
      submit: (_payload: any) => {},
      cancel: () => {},
      confirmation: () => {},
    })

    const returnedData = {
      // Layout
      formEl,
      confirmationEl,
      isEditing,
      isLoading,
      isSubmitPrevented,
      isSubmitDisabled,
      isSubmitConfirmation,
      hasConfirmation,

      // Errors
      errors,

      // Methods
      handleSubmit,
      throttledSubmit,
      cancel,

      // Emits
      emits,
    }

    return returnedData
  }, { injectionKey })

  return injectionState
}

export function useFormStore(payload?: IConfig) {
  let injectionKey = payload?.injectionKey ?? injectLocal(FORM_ID_KEY, undefined)

  if (!injectionKey) {
    const uuid = generateUUID()
    provideLocal(FORM_ID_KEY, uuid)
    injectionKey = uuid
  }

  const [useProvideFormStore, useConsumeFormStore] = createStore(injectionKey)!

  return useConsumeFormStore() ?? useProvideFormStore(payload)
}
