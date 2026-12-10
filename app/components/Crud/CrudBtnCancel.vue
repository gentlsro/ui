<script setup lang="ts" vapor>
// Store
import { useFormStore } from '../Form/stores/form.store'

type IProps = {
  disabled?: boolean
  editing?: boolean
}

const props = defineProps<IProps>()

const emits = defineEmits<{
  (e: 'cancel'): void
}>()

// Store
const { isEditing: isEditingStore } = useFormStore()

// Layout
const isEditing = defineModel<boolean>('isEditing', { default: true })

if (props.editing === undefined) {
  isEditing.value = isEditingStore.value
}

syncRef(isEditing, isEditingStore)

function handleCancel() {
  isEditing.value = false
  emits('cancel')
}
</script>

<template>
  <Btn
    size="xm"
    preset="CLOSE"
    :label="$t('general.cancel')"
    :disabled
    @click="handleCancel"
  >
    <slot />
  </Btn>
</template>
