<script setup lang="ts" vapor>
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

function handleClick() {
  if (props.clearConfirmation) {
    confirmation.value?.show()
  } else {
    emits('clear')
  }
}

// (in a field, a small one's icon follows the field: `data-size` on its wrapper)
const ICON_SIZES = {
  xs: 'size-3.5',
  sm: 'size-5',
  md: 'size-6',
  lg: 'size-7',
} as const

const iconClass = computed(() => {
  return [
    'i-eva:close-fill group-data-[size=sm]/wrapper:size-4',
    ICON_SIZES[props.size as keyof typeof ICON_SIZES],
  ]
})
</script>

<template>
  <Btn
    ref="button"
    :aria-label="$t('general.clear')"
    v-bind="$attrs"
    :icon="iconClass"
    class="text-ca pointer-coarse:min-h-8 pointer-coarse:min-w-8"
    size="auto"
    tabindex="-1"
    data-slot="clear"
    :class="`size--${size}`"
    @click.stop.prevent="handleClick"
  />
  <!-- Keep the Vapor overlay outside the VDOM button's default slot. -->
  <MenuConfirmation
    v-if="clearConfirmation"
    ref="confirmation"
    manual
    :target="buttonElement"
    :reference-target="buttonElement"
    :confirmation-text="clearConfirmation"
    @ok="emits('clear')"
  />
</template>
