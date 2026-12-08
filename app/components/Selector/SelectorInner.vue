<script setup lang="ts" vapor>
// Types
import type { ISelectorProps } from './types/selector-props.type'
import type { ISelectorEmits } from './types/selector-emits.type'

// Store
import { useSelectorStore } from './stores/selector.store'
import { getListItem, getListItemLabel } from '../List/functions/helpers'
import { UILink } from '#components'

// Constants
import { SELECTOR_DEFAULT_PROPS } from './constants/selector-default-props'

type IProps = Pick<
  ISelectorProps,
  | 'useScroller' | 'ui' | 'maxChipsRows' | 'readonly' | 'disabled'
  | 'emptyValue' | 'multi' | 'optionLabel' | 'to' | 'name' | 'chipProps'
  | 'noItemsRemove' | 'noTruncate'
> & { emits: ISelectorEmits }

const props = defineProps<IProps>()

// Store
const { model, optionByKey } = useSelectorStore()

// Layout
const isMulti = toRef(props, 'multi')
const readonly = toRef(props, 'readonly')

function resolveTo(item: any) {
  if (typeof props.to === 'function') {
    return props.to(item)
  }

  return props.to
}

const modelArray = computed(() => {
  if (isNil(model.value) || model.value === props.emptyValue) {
    return []
  }

  return Array.isArray(model.value) ? model.value : [model.value]
})

const maxHeight = computed(() => {
  return `${(props.maxChipsRows ?? 0) * 24}px`
})

const isEditable = computed(() => {
  return !props.readonly && !props.disabled
})

function isLast(idx: number) {
  return idx === modelArray.value.length - 1
}

function handleRemove(idx: number) {
  if (Array.isArray(model.value)) {
    const item = model.value[idx]
    props.emits('unselect:item', item)

    model.value = model.value.toSpliced(idx, 1)
  } else {
    props.emits('unselect:item', model.value)
    model.value = props.emptyValue
  }
}

// Styles - inner
const innerClass = computed(() => {
  return props.ui?.innerClass?.({
    defaults: SELECTOR_DEFAULT_PROPS.ui.innerClass(),
  })
})

const innerStyle = computed(() => {
  return props.ui?.innerStyle?.()
})
</script>

<template>
  <Component
    :is="to ? UILink : 'span'"
    v-if="!isMulti"
    :to="resolveTo(getListItem(model, optionByKey) ?? model)"
    :target="to ? '_blank' : undefined"
    :class="{ truncate: !noTruncate }"
  >
    <slot
      :item="getListItem(model, optionByKey) ?? model"
      :index="0"
      :option-by-key
      :is-last="isLast(0)"
    >
      {{ getListItemLabel(model, optionLabel, optionByKey) }}
    </slot>
  </Component>

  <HorizontalScroller
    v-else-if="useScroller"
    :arrow-tabindex="-1"
    :class="innerClass"
    :style="innerStyle"
  >
    <template
      v-for="(item, idx) in modelArray"
      :key="idx"
    >
      <slot
        :item="getListItem(item, optionByKey) ?? item"
        :index="idx"
        :option-by-key
        :is-last="isLast(idx)"
      >
        <SelectorChip
          :chip="item"
          :option-label
          :option-by-key
          :readonly
          :disabled
          :no-items-remove
          target="_blank"
          :chip-props
          :to="resolveTo(item)"
          @remove="handleRemove(idx)"
        />
      </slot>
    </template>
  </HorizontalScroller>

  <ScrollArea
    v-else
    class="selector__inner"
    :class="[innerClass, { 'is-editable': isEditable }]"
    :style="{ ...innerStyle, maxHeight }"
  >
    <template
      v-for="(item, idx) in modelArray"
      :key="idx"
    >
      <slot
        :item="getListItem(item, optionByKey) ?? item"
        :index="idx"
        :option-by-key
        :is-last="isLast(idx)"
        :handle-remove="() => handleRemove(idx)"
      >
        <SelectorChip
          :chip="item"
          :option-label
          :option-by-key
          :readonly
          :disabled
          :no-items-remove
          target="_blank"
          :chip-props
          :to="resolveTo(item)"
          @remove="handleRemove(idx)"
        />
      </slot>
    </template>
  </ScrollArea>
</template>

<style lang="scss" scoped>
.selector__inner {
  @apply flex items-center gap-1 flex-wrap;

  // A chip never gets wider than the field: its label truncates instead of overflowing behind the field's edge
  > :deep(*) {
    @apply max-w-full min-w-0;
  }
}
</style>
