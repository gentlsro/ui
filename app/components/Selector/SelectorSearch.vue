<script setup lang="ts" vapor>
// The search of a Selector's menu: ui-sdk's combobox input over the List's search; with `noSearch` it stays as the
// keyboard's target (moves, picks, typeahead) but shows nothing
import { ComboboxInput } from '@ui-sdk/vue/combobox'

// Store
import { useListStore } from '../List/stores/list.store'

const props = defineProps<{
  noSearch?: boolean
  placeholder?: string
  inputProps?: Record<string, any>
}>()

defineEmits<{
  (e: 'keydown', ev: KeyboardEvent): void
}>()

// Store
const { classes, isLoading, search, addItemArk } = useListStore()

const validation = computed(() => addItemArk.getMeta('search'))
const errorId = useId()

const hasError = computed(() => !!validation.value?.errors?.length)
</script>

<template>
  <!-- `list-search__container` is a hook (a Selector menu opening above moves it last): no style of its own -->
  <div
    data-slot="search"
    class="list-search__container"
    :class="[classes.search, { 'sr-only': props.noSearch }]"
  >
    <div
      class="flex items-center gap-2 rounded-custom border border-line px-2 focus-within:border-primary"
      :data-invalid="hasError || undefined"
    >
      <div
        data-slot="search-icon"
        class="i-carbon:search shrink-0 text-muted"
        aria-hidden="true"
      />

      <ComboboxInput
        autofocus
        :placeholder="placeholder || $t('general.search')"
        :aria-label="$t('general.search')"
        :aria-invalid="hasError || undefined"
        :aria-describedby="hasError ? errorId : undefined"
        data-cy="list-search"
        class="h-8 min-w-0 flex-1 bg-transparent text-sm outline-none"
        v-bind="inputProps"
        @keydown="$emit('keydown', $event)"
      />

      <LoaderBlock
        v-if="isLoading"
        data-slot="loading"
        size="h-5 w-5"
        class="shrink-0"
      />

      <button
        v-else-if="search"
        type="button"
        tabindex="-1"
        data-slot="clear"
        class="i-eva:close-fill shrink-0 text-muted hover:text-ink"
        :aria-label="$t('general.clear')"
        @mousedown.prevent
        @click="search = ''"
      />
    </div>

    <span
      v-if="hasError"
      :id="errorId"
      class="text-xs text-danger-ink"
      aria-live="polite"
    >{{ validation?.message }}</span>
  </div>
</template>
