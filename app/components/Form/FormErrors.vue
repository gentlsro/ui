<script setup lang="ts" vapor>
// Types
import type { IFormProps } from './types/form-props.type'

// Functions
import { useFormStore } from './stores/form.store'
import { useFormErrors } from './composables/useFormErrors'

type IProps = Pick<IFormProps, 'errorsSectionProps' | 'errors'>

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
  <Section
    v-if="errorsExtended.length"
    v-bind="errorsSectionProps"
  >
    <Banner
      v-for="error in errorsExtended"
      :key="error.errorText"
      variant="error"
      dismissable
      icon-center
      :counter="error.count"
      :label="$t(error.errorText)"
      @dismiss="handleDismissError(error)"
    />
  </Section>
</template>
