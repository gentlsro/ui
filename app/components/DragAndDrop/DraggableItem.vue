<script setup lang="ts" vapor generic="T extends IItem">
type IProps = {
  item: T
  tag?: string
}

const props = defineProps<IProps>()

type DraggableElement = HTMLElement & {
  'get-item'?: () => T
}

const itemEl = useTemplateRef<DraggableElement>('itemEl')

// Layout
const componentTag = computed(() => {
  return props.tag || 'div'
})

function getItem() {
  return props.item
}

// A changed `tag` replaces the element, which needs the accessor again
watch(itemEl, el => {
  if (el) {
    el['get-item'] = getItem
  }
}, { immediate: true, flush: 'post' })
</script>

<template>
  <Component
    :is="componentTag"
    ref="itemEl"
    data-draggable-item
  >
    <slot />
  </Component>
</template>

<style lang="scss" scoped>
.is-dragged[data-draggable-item] {
  position: relative;

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: var(--radius-custom);
    background-color: var(--color-primary);
  }
}
</style>
