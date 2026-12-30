<script setup lang="ts">
// Types
import type { IFormProps } from './types/form-props.type'

// Functions
import { useFormStore } from './stores/form.store'
import { useFormErrors } from './composables/useFormErrors'

type IProps = Pick<IFormProps, 'errorsSectionProps' | 'errors'> & {
  /**
   * The summary's id: the form names it in `aria-describedby` while it shows
   */
  id?: string
}

defineProps<IProps>()

const { errors } = useFormStore()

// Writing the store emits `update:errors` from the form, so a dismissed error
// leaves the model and shows again when it is set again
const { errorsExtended, handleDismissError } = useFormErrors(
  errors,
  (_event: 'update:errors', filtered: string[]) => errors.value = filtered,
)
</script>

<template>
  <!-- The error summary: announced when it appears, and the form's description while it shows -->
  <Section
    v-if="errorsExtended.length"
    v-bind="errorsSectionProps"
    :id
    role="alert"
    data-slot="form-errors"
    :ui="{ content: 'flex flex-col gap-1.5', ...errorsSectionProps?.ui }"
  >
    <!-- (without its own role: the summary around it is the alert) -->
    <Banner
      v-for="error in errorsExtended"
      :key="error.errorText"
      :role="null"
      variant="error"
      dismissable
      icon-center
      :counter="error.count > 1 ? error.count : undefined"
      :label="$t(error.errorText)"
      @dismiss="handleDismissError(error)"
    />
  </Section>
</template>
