<script setup lang="ts" vapor>
// Types
import type { IInputBlockProps } from './types/input-block-props.type'

// Functions
import { useMiniCardUtils } from '../Card/functions/useMiniCardUtils'

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(defineProps<IInputBlockProps>(), {
  emptyValueString: '-',
})

// Utils
const { getMiniCardProps } = useMiniCardUtils()

const miniCardProps = getMiniCardProps(props)

// Validation
const validation = toRef(props, 'validation')

const path = computed(() => {
  return validation.value?.path
})
</script>

<template>
  <MiniCard
    v-if="!editable"
    :name="name || path"
    v-bind="{ ...miniCardProps, ...$attrs }"
    class="input-block__readonly min-h-14.5"
  >
    <template
      v-if="$slots.readonly"
      #default="{ val }"
    >
      <slot
        name="readonly"
        :val="val"
      />
    </template>
  </MiniCard>

  <div
    v-show="editable"
    class="input-block flex min-h-14.5 items-start gap-3 rounded-custom px-2"
    :name="name || path"
    v-bind="editable ? $attrs : undefined"
  >
    <div
      v-if="miniCardProps.icon"
      data-slot="icon-container"
      class="mt-2 shrink-0"
    >
      <div
        data-slot="icon"
        class="icon mt-1 size-5"
        :class="miniCardProps.icon"
      />
    </div>
    <div class="min-w-0 grow">
      <slot />
    </div>
  </div>
</template>
