<script setup lang="ts" vapor>
type IProps = {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number | string
  color?: string
}

const props = withDefaults(defineProps<IProps>(), {
  size: 'md',
  color: 'fill-primary',
})

const isNumericSize = computed(() => {
  return typeof props.size === 'number' || /^\d+(?:\.\d+)?$/.test(props.size)
})

const loaderClass = computed(() => {
  switch (props.size) {
    case 'xs':
      return 'h-5 w-10'

    case 'sm':
      return 'h-10 w-20'

    case 'xm':
      return 'h-8 w-16'

    case 'md':
      return 'h-12 w-24'

    case 'lg':
      return 'h-16 w-32'

    case 'xl':
      return 'h-20 w-40'

    default:
      return isNumericSize.value ? undefined : props.size as string
  }
})

// UnoCSS cannot extract a runtime `h-${size}` class, so numeric sizes keep
// the spacing scale (1 unit = 0.25rem) through an inline style
const loaderStyle = computed(() => {
  if (!isNumericSize.value) {
    return undefined
  }

  const size = `${Number(props.size) * 0.25}rem`

  return { height: size, width: size }
})
</script>

<template>
  <svg
    id="L4"
    version="1.1"
    xmlns="http://www.w3.org/2000/svg"
    xmlns:xlink="http://www.w3.org/1999/xlink"
    x="0px"
    y="0px"
    viewBox="0 0 100 100"
    enable-background="new 0 0 0 0"
    xml:space="preserve"
    data-cy="loader"
    :class="loaderClass"
    :style="loaderStyle"
  >
    <circle
      stroke="none"
      cx="0"
      cy="50"
      r="14"
      :class="color"
    >
      <animate
        attributeName="opacity"
        dur="1s"
        values="0;1;0"
        repeatCount="indefinite"
        begin="0.1"
      />
    </circle>

    <circle
      stroke="none"
      cx="50"
      cy="50"
      r="14"
      :class="color"
    >
      <animate
        attributeName="opacity"
        dur="1s"
        values="0;1;0"
        repeatCount="indefinite"
        begin="0.2"
      />
    </circle>

    <circle
      stroke="none"
      cx="100"
      cy="50"
      r="14"
      :class="color"
    >
      <animate
        attributeName="opacity"
        dur="1s"
        values="0;1;0"
        repeatCount="indefinite"
        begin="0.3"
      />
    </circle>
  </svg>
</template>
