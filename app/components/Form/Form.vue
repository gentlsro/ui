<script setup lang="ts">
import { bindAvoidKeyboard } from '@ui-sdk/core'

// Types
import type { IFormProps } from './types/form-props.type'

// Theme
import { formTheme } from './form.theme'

// Functions
import { useForm } from './composables/useForm'
import { useFormUtils } from './composables/useFormUtils'

// Store
import { FORM_ID_KEY, useFormStore } from './stores/form.store'

// Provide / Inject
import { formBeforeSubmitKey, formSubmitKey } from './provide/form.provide'

const props = withDefaults(defineProps<IFormProps>(), {
  ...getComponentProps('form'),
})

const emits = defineEmits<{
  (e: 'update:isEditing', value: IFormProps['isEditing']): void
  (e: 'submit', payload?: any): void
  (e: 'cancel'): void
  (e: 'confirmation'): void
  (e: 'update:errors', errors: string[]): void
}>()

// Init (an id of the tree, not a random one: a server's render of a form is the same each time, and can be kept)
const uuid = useId()
provideLocal(FORM_ID_KEY, uuid)

// (SSR-stable, unlike the store key: the form points at it with `aria-describedby`)
const errorsId = `${useId()}-errors`

// Utils
const { getFormControlsProps } = useFormUtils()

const mergedProps = computed(() => {
  return getComponentMergedProps('form', props)
})

// Store
const { lastPointerDownType } = storeToRefs(useUIStore())
const {
  formEl,
  isEditing,
  isLoading,
  hasConfirmation,
  errors,
  emits: storeEmits,
  handleSubmit,
  beforeSubmit,
} = useFormStore({ formProps: props })

// Set emits

storeEmits.value.submit = (payload: any) => {
  emits('submit', payload)
  focusFirstInvalidField()
}
storeEmits.value.cancel = () => emits('cancel')
storeEmits.value.confirmation = () => emits('confirmation')

// State
const formControlsProps = getFormControlsProps(props)

// When no controls are available, we put the editing mode active
if (props.noControls || props.noEditControls || !props.editControls) {
  isEditing.value = true
}

// Layout
const { hasKeyboardShortcuts, handleEnter } = useForm(props)

function handleFocusFirstInput() {
  focusFirstInput({ el: formEl.value, lastPointerDownType: lastPointerDownType.value })
}

// A submit handler that validates marks the failing fields `aria-invalid` (InputWrapper does): once they render,
// the first one takes the focus, unless the focus already sits in an invalid field
async function focusFirstInvalidField() {
  await nextTick()

  const form = formEl.value
  const active = document.activeElement
  const invalid = '[aria-invalid="true"]'

  if (!form || (form.contains(active) && active?.closest(invalid))) {
    return
  }

  // Hidden or disabled controls cannot take focus. Try the next error in DOM order.
  for (const field of form.querySelectorAll<HTMLElement>(invalid)) {
    if (field.matches(':disabled, [aria-disabled="true"]')) {
      continue
    }

    field.focus()
    if (document.activeElement !== active) {
      break
    }
  }
}

const { start: scheduleFocus } = useTimeoutFn(handleFocusFirstInput, 0, { immediate: false })

// When triggering the edit mode, we want to focus the first input
watch(isEditing, isEditing => {
  // Potentially focus the first input
  if (isEditing && props.focusFirstInput) {
    // We need a timeout to
    // 1. Wait for the form to be rendered
    // 2. Potentially prevent the `e` key being inputted into the input
    scheduleFocus()
  }
})

// We also try to focus the first input when the form is mounted
onMounted(() => {
  if (props.focusFirstInput) {
    scheduleFocus()
  }
})

// We provide the form submit key
provide(formSubmitKey, handleSubmit)
provide(formBeforeSubmitKey, beforeSubmit)

// Controls at the bottom stay above the on-screen keyboard (iOS keeps a sticky bar under it)
const controlsEl = useTemplateRef<HTMLElement>('controlsEl')

watch([controlsEl, () => props.controlsOnTop], ([el, isOnTop], _prev, onCleanup) => {
  if (el && !isOnTop) {
    onCleanup(bindAvoidKeyboard(el))
  }
}, { flush: 'post' })

// Styles
const hasErrors = computed(() => !!errors.value?.length)

const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = formTheme({ controlsOnTop: props.controlsOnTop })

  return {
    base: theme.base({ class: own?.base }),
    content: theme.content({ class: own?.content }),
    controls: theme.controls({ class: own?.controls }),
  }
})

defineExpose({
  element: formEl,
})
</script>

<template>
  <!-- An `aria-label` or `aria-labelledby` on the Form reaches the <form> and makes it a form landmark -->
  <!-- `dialog`: a submit before hydration must not reload the page with the fields in the URL -->
  <form
    ref="formEl"
    method="dialog"
    data-slot="form"
    :data-editing="isEditing || undefined"
    :data-label-forced-visible="labelForcedVisibility || undefined"
    :aria-busy="isLoading || undefined"
    :aria-describedby="hasErrors && !$slots.errors ? errorsId : undefined"
    :class="ui.base"
    autocomplete="off"
    novalidate
    .handleEnter
    @submit.stop.prevent="handleSubmit()"
    @keydown.enter="handleEnter"
  >
    <slot name="above" />

    <Component
      :is="contentElement ?? 'div'"
      data-slot="content"
      :class="ui.content"
    >
      <slot :submit="handleSubmit" />
    </Component>

    <slot name="errors">
      <LazyFormErrors
        v-if="hasErrors"
        :id="errorsId"
        :errors-section-props="mergedProps.errorsSectionProps"
      />
    </slot>

    <slot
      v-if="!noControls && hasControls !== false"
      name="controls"
      :submit="handleSubmit"
      :ui="mergedProps.ui"
      :has-keyboard-shortcuts
      :has-confirmation
      :cancel-btn-props="mergedProps.cancelBtnProps"
      :submit-btn-props="mergedProps.submitBtnProps"
      :edit-btn-props="mergedProps.editBtnProps"
    >
      <div
        ref="controlsEl"
        data-slot="controls"
        :data-position="controlsOnTop ? 'top' : 'bottom'"
        :class="ui.controls"
      >
        <slot name="controls-start" />

        <FormControls
          v-bind="formControlsProps"
          :no-enter
          :ui="mergedProps.ui"
          :has-confirmation
          :has-keyboard-shortcuts
          :cancel-btn-props="mergedProps.cancelBtnProps"
          :submit-btn-props="mergedProps.submitBtnProps"
          :edit-btn-props="mergedProps.editBtnProps"
        >
          <template #prepend>
            <slot name="submit-prepend" />
          </template>

          <template #append>
            <slot name="submit-append" />
          </template>
        </FormControls>
      </div>
    </slot>
  </form>
</template>
