<script setup lang="ts">
// Types
import type { ISelectorProps } from './types/selector-props.type'
import type { ISelectorEmits } from './types/selector-emits.type'

// Store
import { useSelectorStore } from './stores/selector.store'
import { getListItem, getListItemLabel } from '../List/functions/helpers'
import { UILink } from '#components'

type IProps = Pick<
  ISelectorProps,
  | 'useScroller' | 'maxChipsRows' | 'readonly' | 'disabled'
  | 'emptyValue' | 'multi' | 'optionLabel' | 'to' | 'name' | 'chipProps'
  | 'noItemsRemove' | 'noTruncate'
> & {
  emits: ISelectorEmits

  /**
   * The classes of the multi Selector's chips container (`ui.inner` over the theme)
   */
  innerClass?: string
}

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
  const rows = props.maxChipsRows ?? 0

  return rows > 0 ? `${rows * 24 + (rows - 1) * 4}px` : '0px'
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
      :handle-remove="() => handleRemove(0)"
    >
      {{ getListItemLabel(model, optionLabel, optionByKey) }}
    </slot>
  </Component>

  <HorizontalScroller
    v-else-if="useScroller"
    :arrow-tabindex="-1"
    data-slot="inner"
    :class="innerClass"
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
  </HorizontalScroller>

  <!-- `selector__inner` is a hook: it carries no style of its own. The chips lay out in the scroll area's content -->
  <LazyScrollArea
    v-else
    data-slot="inner"
    class="selector__inner"
    :style="{ maxHeight }"
    :ui="{ content: innerClass }"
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
  </LazyScrollArea>
</template>
