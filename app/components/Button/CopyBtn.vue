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
const btnEl = useTemplateRef<{ element?: HTMLElement }>('btnEl')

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

defineExpose({
  element: computed(() => btnEl.value?.element),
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
    ref="btnEl"
    :size="copyBtnSize"
    :tooltip
    :label
    :name
    :aria-label
    :ui
    :disabled
    :loading
    :no-uppercase
    no-dim
    :ripple="false"
    no-hover-effect
    data-slot="copy-btn"
    :data-state="copied ? 'copied' : 'idle'"
    class="copy-btn outline-1 [&:not(:disabled)]:bg-surface"
    :class="copied ? 'outline-solid! outline-positive-ink!' : 'outline-dotted! outline-line!'"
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

<style scoped>
.copy-btn .icon {
  width: 1rem;
  height: 1rem;
  color: var(--color-muted);
}

.copy-btn[data-size='xs'] .icon {
  width: 0.75rem;
  height: 0.75rem;
  margin-inline: 2px;
}

.copy-btn[data-size='sm'] .icon {
  width: 0.875rem;
  height: 0.875rem;
  margin-inline: 2px;
}

.copy-btn[data-size='md'] .icon {
  width: 1.125rem;
  height: 1.125rem;
  margin-inline: 2px;
}
</style>
