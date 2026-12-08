<script setup lang="ts" vapor>
// Store
import { useListStore } from './stores/list.store'

type IProps = {
  item: IGroupRow
}

const props = defineProps<IProps>()

// Store
const { classes, emits, itemFocusedIdx } = useListStore()

function handleClick() {
  emits.value.groupClick(props.item)
}
</script>

<template>
  <!-- A header between the options, not one of them; `list-row-group` is a hook (drag and drop, tests) -->
  <div
    role="presentation"
    data-slot="group"
    class="list-row-group"
    :class="classes.group"
    :style="{ '--level': item.groupIdx }"
    :data-id="item.id"
    @mouseenter="itemFocusedIdx = -1"
    @click="handleClick"
  >
    <slot>
      <span>{{ item.label }}</span>
    </slot>
  </div>
</template>
