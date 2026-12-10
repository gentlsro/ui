<script setup lang="ts" vapor>
// Types
import type { ICrudEditBtnProps } from './types/crud-btn-props.type'

// Theme
import { crudEditBtnTheme } from './crud.theme'

// Store
import { useFormStore } from '../Form/stores/form.store'

const props = withDefaults(defineProps<ICrudEditBtnProps>(), {
  ...getComponentProps('crudEditBtn'),
})

// Constants
// The cover zooms in when the form leaves editing and fades out upwards when it enters editing
const transitionProps = {
  enterActiveClass: 'transition-[opacity,scale] duration-250 ease-out motion-reduce:transition-none',
  enterFromClass: 'scale-50 opacity-0',
  leaveActiveClass: 'transition-[opacity,translate] duration-350 ease-in motion-reduce:transition-none',
  leaveToClass: '-translate-y-4 opacity-0',
}

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('crudEditBtn', props)
})

// Store
const { isEditing: isEditingStore } = useFormStore()

// Layout
const isEditing = defineModel<boolean>('isEditing', { default: true })

if (props.editing === undefined) {
  isEditing.value = isEditingStore.value
}

syncRef(isEditing, isEditingStore)

// Styles
const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = crudEditBtnTheme()

  return {
    base: theme.base({ class: own?.base }),
    btn: theme.btn({ class: own?.btn }),
    icon: `i-material-symbols:edit-rounded ${theme.icon({ class: own?.icon })}`,
  }
})
</script>

<template>
  <Transition v-bind="transitionProps">
    <div
      v-if="!isEditing"
      data-slot="edit-wrapper"
      :class="ui.base"
    >
      <Btn
        no-dim
        :disabled
        :class="ui.btn"
        :label="$t('general.edit')"
        :icon="ui.icon"
        data-cy="crud-edit-button"
        aria-keyshortcuts="E"
        v-bind="mergedProps.btnProps"
        @click="isEditing = true"
      >
        <slot />
      </Btn>
    </div>
  </Transition>
</template>
