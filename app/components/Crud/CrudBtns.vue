<script setup lang="ts">
// Types
import type { CrudAction } from './types/crud-action.type'
import type { ICrudBtnProps, ICrudBtnsProps } from './types/crud-btn-props.type'

// Constants
import { $bp } from '../../constants/breakpoints'

// Theme
import { crudBtnsTheme } from './crud.theme'

const props = withDefaults(defineProps<ICrudBtnsProps>(), {
  ...getComponentProps('crudBtns'),
  btnConfirmationPosition: 'bottom',
})

defineEmits<{
  (e: 'add'): void
  (e: 'save'): void
  (e: 'delete'): void
  (e: 'archive'): void
  (e: 'restore'): void
}>()

defineSlots<{
  'prepend'?: (payload: {
    loaderType: 'inline' | 'block'
    labels: boolean | undefined
  }) => void
  'append'?: (payload: {
    loaderType: 'inline' | 'block'
    labels: boolean | undefined
  }) => void
  'delete-confirmation'?: () => void
}>()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('crudBtns', props)
})

// State
const isSaved = autoResetRef(false, 2000)
const isDeleted = autoResetRef(false, 2000)
// const isRestored = autoResetRef(false, 2000)
// const isArchived = autoResetRef(false, 2000)

// Utils
const route = useRoute()

// Layout
const isMounted = ref(false)
const largeViewport = $bp.lg
const loaderType = computed(() => {
  return isMounted.value && largeViewport.value && props.labels ? 'inline' : 'block'
})

onMounted(() => isMounted.value = true)

const crudBtnProps = computed<ICrudBtnProps>(() => ({
  btnProps: mergedProps.value.btnProps,
  loading: props.loading,
  noLabel: !props.labels,
}))

const addTarget = computed(() => {
  if (props.addTo === false) {
    return undefined
  }

  return props.addTo ?? $p(`${route.path}/create`)
})

// Actions
const actionsDefault = ref<Record<CrudAction, boolean>>({
  add: false,
  archive: false,
  save: false,
  delete: false,
  restore: false,
  edit: false,
})

const availableActions = computed(() => ({
  ...actionsDefault.value,
  ...(props.actions === true ? {} : props.actions),
}))

const hasAnyAction = computed(() => {
  return Object.values(availableActions.value).some(Boolean)
})

// Styles
const ui = computed(() => {
  return {
    base: crudBtnsTheme({ labels: !!props.labels }).base({ class: mergedProps.value?.ui?.base }),
  }
})

defineExpose({
  save: () => (isSaved.value = true),
  delete: () => (isDeleted.value = true),
})
</script>

<template>
  <div
    v-if="hasAnyAction || !!actions"
    data-slot="crud-btns"
    :data-labels="labels || undefined"
    :class="ui.base"
  >
    <slot
      name="prepend"
      :loader-type="loaderType"
      :labels="labels"
    />

    <CrudBtnAdd
      v-if="availableActions.add && !availableActions.restore"
      v-bind="crudBtnProps"
      :to="addTarget"
      @click="$emit('add')"
    />

    <CrudBtnSave
      v-if="availableActions.save && !availableActions.restore"
      v-bind="crudBtnProps"
      @save="$emit('save')"
    />

    <DeleteBtn
      v-if="availableActions.delete && !availableActions.restore"
      :label="$t('general.delete')"
      v-bind="crudBtnProps"
      @delete="$emit('delete')"
    >
      <template #confirmation>
        <slot name="delete-confirmation" />
      </template>
    </DeleteBtn>

    <CrudBtnArchive
      v-if="availableActions.archive || availableActions.restore"
      v-bind="crudBtnProps"
      :is-archived="availableActions.restore"
      @archive="availableActions.restore ? $emit('restore') : $emit('archive')"
    />

    <slot
      name="append"
      :loader-type="loaderType"
      :labels="labels"
    />
  </div>
</template>
