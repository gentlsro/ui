<script setup lang="ts" vapor>
import type { CSSProperties } from 'vue'

// Types
import type { ITextInputProps } from '../TextInput/types/text-input-props.type'

type IProps = {
  modelValue?: string | null
  readonly?: boolean
  search?: string
  noSearch?: boolean
  minSearchLength?: number
  searchInputProps?: ITextInputProps
  ui?: {
    searchClass?: ClassType
    searchStyle?: CSSProperties
    contentClass?: ClassType
    contentStyle?: CSSProperties
  }
}

const props = withDefaults(defineProps<IProps>(), {
  minSearchLength: 1,
})

// Utils
const { isLoading, fn } = useFn({
  source: { type: 'component', name: 'icon' },
})

// Layout
const model = defineModel<IProps['modelValue']>('modelValue')
const search = defineModel<string>('search')
const icons = ref<string[]>([])

// Data fetching
/** The search without its collection prefix, `mdi:arrow` → `arrow` */
const searchQuery = computed(() => {
  const searchStr = search.value?.trim() ?? ''

  return searchStr.includes(':')
    ? searchStr.split(':').slice(1).join(':').trim()
    : searchStr
})

const hasMinimumSearch = computed(() => {
  return searchQuery.value.length >= props.minSearchLength
})

function getIcons() {
  // `$fetch` encodes the query itself
  return $fetch<{ icons: string[] }>('https://api.iconify.design/search', {
    query: { query: searchQuery.value },
  })
}

async function fetchAndSetIcons() {
  // A bare prefix such as `mdi:` has nothing to search for
  if (!hasMinimumSearch.value) {
    icons.value = []

    return
  }

  const requestedSearch = search.value

  try {
    const res = await fn(getIcons)

    if (search.value === requestedSearch) {
      icons.value = res?.icons ?? []
    }
  } catch {
    if (search.value === requestedSearch) {
      icons.value = []
    }
  }
}

function selectIcon(icon: string) {
  if (!props.readonly) {
    model.value = icon
  }
}

watchThrottled(search, fetchAndSetIcons, {
  immediate: true,
  throttle: 500,
  leading: true,
  trailing: true,
})
</script>

<template>
  <div class="icon-picker">
    <!-- Search -->
    <slot
      v-if="!noSearch"
      name="search"
    >
      <div class="icon-picker__search">
        <SearchInput
          v-model="search"
          autofocus
          :debounce="500"
          :loading="isLoading"
          :placeholder="$t('general.searchIcon')"
          v-bind="searchInputProps"
        />
      </div>
    </slot>

    <slot name="content">
      <ScrollArea
        v-if="icons.length"
        class="icon-picker__content"
        :class="ui?.contentClass"
        :style="ui?.contentStyle"
        immediate
      >
        <button
          v-for="icon in icons"
          :key="icon"
          type="button"
          class="icon-picker__content-item"
          :class="{ 'is-readonly': readonly, 'is-selected': model === icon }"
          :title="icon"
          :aria-label="icon"
          :aria-pressed="model === icon"
          :disabled="readonly"
          @click="selectIcon(icon)"
        >
          <IconPickerIcon
            :name="icon"
            :size="20"
          />
        </button>
      </ScrollArea>

      <!-- Loading -->
      <div
        v-else-if="isLoading"
        class="flex items-center justify-center px-3 py-4"
      >
        <LoaderBlock size="h-5 w-5" />
      </div>

      <!-- Search not long -->
      <div
        v-else-if="!hasMinimumSearch"
        class="px-3 py-2 text-ca text-[0.875rem]"
      >
        {{ $t('general.atLeastCharactersToSearch', { count: minSearchLength }) }}
      </div>

      <!-- No data -->
      <div
        v-else
        class="px-3 py-2 text-ca text-[0.875rem]"
      >
        {{ $t('general.noResults') }}
      </div>
    </slot>
  </div>
</template>

<style lang="scss" scoped>
.icon-picker {
  display: flex;
  flex-direction: column;
  border-radius: var(--radius-custom);
  background-color: var(--color-surface);
  color: var(--color-ink);
  overflow: auto;
}

.icon-picker__search {
  padding: 0.375rem 0.375rem 0;
}

.icon-picker__content {
  display: grid;
  flex-grow: 1;
  gap: 0.25rem;
  max-height: 17.5rem;
  padding: 0.375rem;
  border-radius: var(--radius-custom);
  overflow: auto;

  grid-template-columns: repeat(auto-fill, minmax(2rem, 1fr));
}

.icon-picker__content-item {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 2rem;
  padding: 0;
  border: 0;
  border-radius: var(--radius-custom);
  background-color: transparent;
  color: var(--color-ink);
  cursor: pointer;
  transition:
    background-color 120ms ease,
    color 120ms ease;

  &:focus-visible {
    outline: 2px solid var(--color-primary);
    outline-offset: -2px;
  }

  &.is-readonly {
    cursor: default;
  }

  &:not(.is-readonly):hover {
    background-color: var(--color-hover);
  }

  &.is-selected {
    background-color: var(--color-selected);
    color: var(--color-primary-ink);
    box-shadow: inset 0 0 0 1px var(--color-primary-line);
  }
}
</style>
