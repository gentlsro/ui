<script setup lang="ts">
import { z } from 'zod'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter your name.'),
  country: z.string().min(1, 'Choose a country.'),
  files: z.array(
    z.instanceof(FileModel).refine(file => file.file.size > 0, 'Choose a non-empty document.'),
  ).min(1, 'Attach a document.'),
})

const countries = ['Czechia', 'Poland', 'Slovakia']

function emptyProfile(): z.infer<typeof schema> {
  return { name: '', country: '', files: [] }
}

const profile = ref(emptyProfile())
const { validate, reset } = useValidation({ schema, state: profile })
const confirmed = ref(false)

function submit() {
  confirmed.value = validate().isValid
}

function startOver() {
  reset()
  profile.value = emptyProfile()
}

watch(profile, () => {
  confirmed.value = false
}, { deep: 1 })
</script>

<template>
  <Form
    label="Validate profile"
    :focus-first-input="false"
    no-shortcuts
    @submit="submit"
  >
    <div class="grid items-start gap-5 sm:grid-cols-2">
      <div class="grid gap-4">
        <TextInput
          v-model="profile.name"
          label="Full name"
          validation-path="name"
          empty-value=""
        />
        <Selector
          v-model="profile.country"
          label="Country"
          validation-path="country"
          :options="countries"
          emit-key
          no-search
        />
      </div>
      <FileInput
        v-model="profile.files"
        label="Supporting document"
        validation-path="files"
        no-preview
      />
    </div>

    <Banner
      v-if="confirmed"
      variant="success"
      label="Profile is valid."
    />

    <template #controls-start>
      <Btn
        label="Start over"
        type="button"
        outlined
        no-uppercase
        size="sm"
        @click="startOver"
      />
    </template>
  </Form>
</template>
