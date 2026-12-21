<script setup lang="ts">
import { INPUT_ICON_SIZE } from '../InputWrapper/input-wrapper.theme'

type IProps = {
  clearConfirmation?: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'auto'
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IProps>(), { size: 'md' })
const emits = defineEmits<{ (e: 'clear'): void }>()
const button = useTemplateRef<{ getElement: () => HTMLElement | undefined }>('button')
const confirmation = useTemplateRef('confirmation')

const buttonElement = computed(() => button.value?.getElement())

const { isMounted, show } = useLazyOverlay({
  overlay: () => confirmation.value,
  anchor: () => buttonElement.value,
})

function handleClick() {
  if (props.clearConfirmation) {
    void show()
  } else {
    emits('clear')
  }
}

const iconClass = computed(() => [
  'i-lucide:x group-data-[size=sm]/wrapper:size-4',
  INPUT_ICON_SIZE[props.size as keyof typeof INPUT_ICON_SIZE],
])
</script>

<template>
  <Btn
    ref="button"
    :aria-label="$t('general.clear')"
    v-bind="$attrs"
    :icon="iconClass"
    class="min-w-6 text-muted pointer-coarse:min-h-8 pointer-coarse:min-w-8"
    size="auto"
    tabindex="-1"
    data-slot="clear"
    :class="`size--${size}`"
    @click.stop.prevent="handleClick"
  />
  <!-- Keep the Vapor overlay outside the VDOM button's default slot. -->
  <LazyMenuConfirmation
    v-if="clearConfirmation && isMounted"
    ref="confirmation"
    manual
    :target="buttonElement"
    :reference-target="buttonElement"
    :confirmation-text="clearConfirmation"
    @ok="emits('clear')"
  />
</template>
