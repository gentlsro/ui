<script setup lang="ts">
import { type } from 'arktype'

const address = reactive({ city: '', zip: '' })
const scope = 'shipping'
const schema = type({ address: { city: 'string >= 2', zip: /^\d{5}$/ } })
const { validation } = useValidation({ scope, schema, state: { address } })
const confirmed = ref(false)

function submit() {
  confirmed.value = validation.validate().isValid
}

watch(address, () => {
  confirmed.value = false
})
</script>

<template>
  <Form
    label="Check address"
    :focus-first-input="false"
    @submit="submit"
  >
    <TextInput
      v-model="address.city"
      label="City"
      empty-value=""
      :validation-path="{ scope, path: 'address.city' }"
    />
    <TextInput
      v-model="address.zip"
      label="Postal code"
      hint="Five digits"
      empty-value=""
      :validation-path="{ scope, path: 'address.zip' }"
    />
    <Banner
      v-if="confirmed"
      variant="success"
      label="Address is valid."
    />
  </Form>
</template>
