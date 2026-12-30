// Types
import type { IFormProps } from '../types/form-props.type'
import type { IFormSubmitCheck } from '../provide/form.provide'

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

    // Waiting for the submit checks, see `formBeforeSubmitKey`
    const isWaiting = ref(false)
    const isLoading = computed(() => isWaiting.value || !!formProps?.loading)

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

    // Submit checks
    const submitChecks = new Set<IFormSubmitCheck>()
    let checkErrors: string[] = []
    let stopWaiting = () => {}

    function beforeSubmit(check: IFormSubmitCheck) {
      submitChecks.add(check)

      return () => {
        submitChecks.delete(check)
      }
    }

    function startChecks() {
      return [...submitChecks].map(check => check()).filter(check => check !== undefined)
    }

    /** Whether the submit goes on: not after a failed check, nor when it was cancelled meanwhile */
    async function settleChecks(checks: Array<Promise<string | undefined>>) {
      isWaiting.value = true

      const stopped = new Promise<undefined>(resolve => stopWaiting = () => resolve(undefined))
      const results = await Promise.race([Promise.all(checks), stopped])
      isWaiting.value = false

      if (!results) {
        return false
      }

      checkErrors = [...new Set(results.filter(message => message !== undefined))]
      if (checkErrors.length) {
        errors.value = [...(errors.value ?? []), ...checkErrors]
      }

      return !checkErrors.length && isEditing.value
    }

    onScopeDispose(() => stopWaiting())

    // Methods
    async function handleSubmit(isConfirmed?: boolean, payload?: any) {
      if (!isEditing.value || isWaiting.value) {
        return
      }

      const isSendable = !isLoading.value && !isSubmitDisabled.value && !isSubmitPrevented.value

      // Also when the field that failed is gone, and its check with it
      if (isSendable && checkErrors.length) {
        errors.value = errors.value?.filter(error => !checkErrors.includes(error))
        checkErrors = []
      }

      // A submit that goes nowhere has nothing to wait for
      if (isSendable && submitChecks.size) {
        // The focused field commits its text first
        if (!isConfirmed) {
          blurFocusedInput()
        }

        // Asked again after a wait: an image may have been added to another editor meanwhile
        let checks = startChecks()
        while (checks.length) {
          if (!await settleChecks(checks)) {
            return
          }

          checks = startChecks()
        }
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
      stopWaiting()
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
      beforeSubmit,
      /** Ends the wait of a submit without sending it */
      stopWaiting: () => stopWaiting(),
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
