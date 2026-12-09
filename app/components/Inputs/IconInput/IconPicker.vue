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
function getSearchQuery() {
  const searchStr = search.value ?? ''

  return searchStr.includes(':')
    ? searchStr.split(':').slice(1).join(':')
    : searchStr
}

function getIcons() {
  // `$fetch` encodes the query itself
  return $fetch<{ icons: string[] }>('https://api.iconify.design/search', {
    query: { query: getSearchQuery() },
  })
}

async function fetchAndSetIcons() {
  // A bare prefix such as `mdi:` has nothing to search for
  if (!search.value || search.value.length < props.minSearchLength || !getSearchQuery()) {
    icons.value = []

    return
  }

  const requestedSearch = search.value
  const res = await fn(getIcons)

  if (search.value === requestedSearch) {
    icons.value = res.icons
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
        <div
          v-for="icon in icons"
          :key="icon"
          class="icon-picker__content-item"
          :class="{ 'is-readonly': readonly, 'is-selected': model === icon }"
          @click="selectIcon(icon)"
        >
          <IconPickerIcon :name="icon" />
        </div>
      </ScrollArea>

      <!-- Search not long -->
      <div
        v-else-if="!search || search.length < minSearchLength"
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
  background-color: white;
  overflow: auto;
}

.dark .icon-picker {
  background-color: #080808;
}

.icon-picker__search {
  padding: 0.25rem 0.25rem 0;
}

.icon-picker__content {
  display: grid;
  flex-grow: 1;
  gap: 0.25rem;
  max-height: 17.5rem;
  padding: 0.25rem;
  border-radius: var(--radius-custom);
  overflow: auto;

  grid-template-columns: repeat(auto-fill, minmax(28px, 1fr));
}

.icon-picker__content-item {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 2rem;
  border-radius: var(--radius-custom);
  cursor: pointer;

  &.is-readonly {
    cursor: default;
  }

  > svg {
    padding: 0.25rem;
  }

  &:hover > svg {
    outline: 1px dashed light-dark(rgb(var(--color-border-rgb, 212 212 212)), rgb(var(--color-border-rgb, 82 82 82)));
  }

  &.is-selected > svg {
    outline: 1px solid;
    outline-color: var(--color-primary) !important;
  }
}
</style>
