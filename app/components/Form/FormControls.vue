<script setup lang="ts">
import { useFormStore } from './stores/form.store'

// Types
import type { IFormProps } from './types/form-props.type'

// Theme
import { formControlsTheme } from './form.theme'

type IProps = {}
  & Pick<
    IFormProps,
    | 'label' | 'ui' | 'noSubmit' | 'submitBtnProps' | 'noEditControls' | 'cancelBtnProps' | 'editDisabled'
    | 'submitConfirmationText' | 'icon' | 'editControls' | 'labelForcedVisibility' | 'editBtnProps'
    | 'noEnter'
  >
  & { hasKeyboardShortcuts: boolean, hasConfirmation: boolean, submit?: Function }

const props = defineProps<IProps>()

// Store
const {
  isEditing,
  confirmationEl,
  isLoading,
  isSubmitDisabled,
  handleSubmit,
  cancel,
} = useFormStore()

// Layout
const editControls = computed(() => {
  if (props.noEditControls || !props.editControls) {
    return
  }

  return {
    cancel: props.editControls === true || props.editControls?.cancel,
    edit: props.editControls === true || props.editControls?.edit,
  }
})

// The confirmation anchors on the submit button: its own host is the
// `display: contents` slot wrapper, which has no box to position against
const submitBtnEl = useTemplateRef<{ element?: HTMLElement }>('submitBtnEl')
const confirmationTarget = () => submitBtnEl.value?.element

// Its code loads on the first submit; the store opens it through this handle
const menuConfirmationEl = useTemplateRef('menuConfirmationEl')
const confirmation = useLazyOverlay({
  overlay: () => menuConfirmationEl.value,
  anchor: confirmationTarget,
})
const { isMounted: isConfirmationMounted } = confirmation

watch(() => props.hasConfirmation && !props.noSubmit, hasMenu => {
  confirmation.cancel()
  confirmationEl.value = hasMenu
    ? {
        show: confirmation.show,
        hide: confirmation.hide,
        focusConfirmButton: () => menuConfirmationEl.value?.focusConfirmButton(),
      }
    : undefined
}, { immediate: true })

// Only an edit can submit: one that ended (by the parent too) takes back the question that still loads
watch(isEditing, isActive => {
  if (!isActive) {
    confirmation.cancel()
  }
}, { flush: 'sync' })

onScopeDispose(() => {
  confirmationEl.value = undefined
})

// Styles
const ui = computed(() => {
  const own = props.ui
  const theme = formControlsTheme({ readonly: !isEditing.value && !!editControls.value })

  return {
    base: theme.base({ class: own?.submitWrapper }),
    submit: theme.submit({ class: own?.submit }),
    cancel: theme.cancel({ class: own?.cancel }),
    hint: theme.hint({ class: own?.hint }),
  }
})
</script>

<template>
  <div
    data-slot="submit-wrapper"
    :class="ui.base"
  >
    <!-- Cancel button -->
    <CrudBtnCancel
      v-if="editControls?.cancel"
      v-bind="cancelBtnProps"
      v-model:is-editing="isEditing"
      :class="ui.cancel"
      aria-keyshortcuts="Control+E Meta+E"
      data-onboarding="form-cancel-btn"
      @cancel="cancel"
    >
      <KeyboardShortcut
        v-if="hasKeyboardShortcuts"
        char="E"
        with-ctrl
        aria-hidden="true"
        :class="ui.hint"
      />
    </CrudBtnCancel>

    <slot name="prepend" />

    <!-- Submit button -->
    <Btn
      v-if="!noSubmit"
      ref="submitBtnEl"
      :class="ui.submit"
      :disabled="isSubmitDisabled"
      :loading="isLoading"
      :label="label ?? $t('general.submit')"
      v-bind="submitBtnProps"
      :icon
      :aria-keyshortcuts="noEnter ? undefined : 'Control+Enter Meta+Enter'"
      type="submit"
      data-cy="save-button"
      data-onboarding="form-save-btn"
    >
      <span class="contents">
        <LazyMenuConfirmation
          v-if="hasConfirmation && isConfirmationMounted"
          ref="menuConfirmationEl"
          manual
          :target="confirmationTarget"
          :reference-target="confirmationTarget"
          :confirmation-text="submitConfirmationText"
          placement="top"
          @ok="handleSubmit(true, $event)"
        />

        <slot name="submit-btn-inner" />

        <KeyboardShortcut
          v-if="hasKeyboardShortcuts"
          with-ctrl
          char="&#9166;"
          aria-hidden="true"
          :class="ui.hint"
        />
      </span>
    </Btn>

    <slot name="append" />

    <!-- Edit button (absolutely positioned) -->
    <CrudEditBtn
      v-if="editControls?.edit"
      v-model:is-editing="isEditing"
      :btn-props="editBtnProps"
      :disabled="editDisabled"
      :ui="{ base: props.ui?.editWrapper, btn: props.ui?.edit }"
    >
      <KeyboardShortcut
        v-if="hasKeyboardShortcuts"
        char="E"
        aria-hidden="true"
        :class="ui.hint"
      />
    </CrudEditBtn>
  </div>
</template>
