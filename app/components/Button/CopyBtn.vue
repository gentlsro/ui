<script setup lang="ts" vapor>
// Types
import type { IBtnProps } from './types/btn-props.type'

const props = withDefaults(defineProps<IBtnProps & {
  modelValue?: any
  position?: 'left' | 'right' | 'top' | 'bottom'
  transform?: (model: any) => string | Promise<string>
  noText?: boolean
}>(), {
  icon: 'i-bx:copy',
})

// Copy
const { copy, copied, isSupported } = useClipboard({ copiedDuring: 2000 })
const isMounted = ref(false)

onMounted(() => isMounted.value = true)

const copyBtnSize = computed(() => {
  switch (props.size) {
    case 'xs':
      return 'xs'
    case 'sm':
      return 'xs'
    case 'md':
      return 'sm'
    case 'lg':
      return 'md'
    case 'auto':
    default:
      return 'auto'
  }
})

// The action names an icon-only button. A label or tooltip names it the way
// Btn would, because a bound `aria-label` replaces Btn's own name.
const ariaLabel = computed(() => {
  const label = typeof props.label === 'function' ? props.label() : props.label

  return String(label || props.tooltip?.label || $t('general.copy'))
})

async function handleCopy() {
  if (props.transform) {
    copy(await props.transform(props.modelValue))

    return
  }

  // Object handling
  if (typeof props.modelValue === 'object' && props.modelValue) {
    copy(JSON.stringify(props.modelValue))

    return
  }

  copy(String(props.modelValue))
}
</script>

<template>
  <Btn
    v-if="isMounted && isSupported"
    :size="copyBtnSize"
    :tooltip
    :label
    :name
    :aria-label="ariaLabel"
    :ui
    :disabled
    :loading
    :no-uppercase
    bg="white dark:darker"
    no-dim
    :ripple="false"
    no-hover-effect
    outline="1px"
    :class="[
      copied
        ? '!outline-positive !outline-solid'
        : '!outline-dotted !outline-ca',
    ]"
    @click.stop.prevent="handleCopy"
  >
    <template #icon>
      <div
        v-if="!copied"
        :class="icon"
        class="icon"
      />
      <Checkmark
        v-else
        class="icon"
      />
    </template>

    <BtnConfirmation
      v-if="!noText"
      :model-value="copied"
      :position
      :label="$t('general.copied')"
    />
  </Btn>
</template>

<style lang="scss" scoped>
.btn {
  .icon {
    @apply w-4 h-4 color-ca;
  }

  &--xs {
    .icon {
      @apply w-3 h-3 m-x-2px;
    }
  }

  &--sm {
    .icon {
      @apply w-3.5 h-3.5 m-x-2px;
    }
  }

  &--md {
    .icon {
      @apply w-4.5 h-4.5 m-x-2px;
    }
  }
}
</style>
