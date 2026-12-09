<script setup lang="ts" vapor>
// Types
import type { IMiniCardProps } from '../Card/types/mini-card-props.type'
import type { IInputWrapperProps } from '../InputWrapper/types/input-wrapper-props.type'

// Functions
import { useMiniCardUtils } from '../Card/functions/useMiniCardUtils'

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(defineProps<IInputBlockProps>(), {
  emptyValueString: '-',
})

type IInputBlockProps = IMiniCardProps & {
  editable?: boolean
  validation?: IInputWrapperProps['validation']
  name?: string
}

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
    class="input-block__readonly"
  >
    <template #default="{ val }">
      <slot
        name="readonly"
        :val="val"
      />
    </template>
  </MiniCard>

  <div
    v-show="editable"
    class="input-block flex items-center"
    :name="name || path"
    v-bind="$attrs"
  >
    <div
      v-if="miniCardProps.icon"
      class="icon"
      :class="miniCardProps.icon"
    />
    <div class="grow">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.icon {
  width: 1.5rem;
  height: 1.5rem;
  translate: 0 0.5rem;
  margin-right: 0.75rem;
  color: var(--Collapse-dropdown-icon-color);
}
</style>
