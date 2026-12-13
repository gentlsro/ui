<script setup lang="ts">
// The search of a Selector's menu: ui-sdk's combobox input over the List's search; with `noSearch` it stays as the
// keyboard's target (moves, picks, typeahead) but shows nothing
import { ComboboxInput } from '@ui-sdk/vue/combobox'

// Store
import { useListStore } from '../List/stores/list.store'

const props = defineProps<{
  noSearch?: boolean
  placeholder?: string
  inputProps?: Record<string, any>
  suppressAutoFocus?: boolean
}>()

const emit = defineEmits<{
  (e: 'keydown', ev: KeyboardEvent): void
  (e: 'allow-focus'): void
}>()

// Store
const { classes, loaderSlot, search, addItemArk } = useListStore()
const uiStore = useUIStore()

const validation = computed(() => addItemArk.getMeta('search'))
const errorId = useId()

const hasError = computed(() => !!validation.value?.errors?.length)
const shouldFocusSearch = computed(() => {
  if (props.noSearch && isTouchPrimary(uiStore.lastPointerDownType)) {
    return false
  }

  return shouldAutofocus(uiStore.lastPointerDownType)
})

let userRequestedFocus = false

watch(() => props.suppressAutoFocus, isSuppressed => {
  if (isSuppressed) {
    userRequestedFocus = false
  }
})

function handleInputFocus(ev: FocusEvent) {
  if (!props.suppressAutoFocus || userRequestedFocus) {
    return
  }

  const target = ev.target as HTMLElement | null
  const sheet = target?.closest<HTMLElement>('[data-presentation="sheet"]')

  if (sheet) {
    sheet.focus({ preventScroll: true })
  } else {
    target?.blur()
  }
}

function handleInputPointerDown(ev: Event) {
  if (props.suppressAutoFocus) {
    userRequestedFocus = true
    ;(ev.target as HTMLInputElement | null)?.removeAttribute('readonly')
    emit('allow-focus')
  }
}
</script>

<template>
  <!-- `list-search__container` is a hook (a Selector menu opening above moves it last): no style of its own -->
  <div
    data-slot="search"
    class="list-search__container"
    :class="[classes.search, { 'sr-only': props.noSearch }]"
  >
    <div
      class="flex items-center gap-2 px-4 data-[invalid]:text-danger-ink"
      :data-invalid="hasError || undefined"
    >
      <ComboboxInput
        :autofocus="shouldFocusSearch"
        :inputmode="props.noSearch ? 'none' : undefined"
        :readonly="suppressAutoFocus || undefined"
        :placeholder="placeholder || $t('general.search')"
        :aria-label="$t('general.search')"
        :aria-invalid="hasError || undefined"
        :aria-describedby="hasError ? errorId : undefined"
        data-cy="list-search"
        class="h-10 min-w-0 flex-1 bg-transparent text-sm font-normal text-ink placeholder:text-subtle outline-none aria-invalid:text-danger-ink"
        :class="{ 'sr-only': props.noSearch }"
        v-bind="inputProps"
        @focus="handleInputFocus"
        @touchstart="handleInputPointerDown"
        @pointerdown="handleInputPointerDown"
        @keydown="$emit('keydown', $event)"
      />

      <LoaderInline
        v-if="loaderSlot === 'search'"
        data-slot="loading"
        size="xs"
        class="shrink-0"
      />

      <button
        v-else-if="search"
        type="button"
        tabindex="-1"
        data-slot="clear"
        class="-mr-1 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-sm text-subtle hover:bg-hover hover:text-ink"
        :aria-label="$t('general.clear')"
        @pointerdown.stop.prevent
        @mousedown.stop.prevent
        @click.stop="search = ''"
      >
        <span
          class="i-lucide:x size-4"
          aria-hidden="true"
        />
      </button>
      <div
        v-else
        data-slot="search-icon"
        class="i-lucide:search size-4 shrink-0 text-subtle"
        aria-hidden="true"
      />
    </div>

    <span
      v-if="hasError"
      :id="errorId"
      data-slot="error"
      class="flex items-center gap-1.5 px-4 pb-1 text-xs font-medium text-danger-ink"
      aria-live="polite"
    >
      <span
        class="i-lucide:circle-alert size-3.5 shrink-0"
        aria-hidden="true"
      />
      <span>{{ validation?.message }}</span>
    </span>
  </div>
</template>
