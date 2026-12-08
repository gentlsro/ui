<script setup lang="ts" vapor>
// Store
import { useMenuStore } from './store/menu.store'

type IProps = {
  transitionDuration?: number
}

const props = defineProps<IProps>()

// Store
const { zIndex, model } = useMenuStore()

// The `floating-overlay` class marks the overlay as a part of the floating UI layer,
// which consumes the clicks in the layers below
</script>

<template>
  <div
    class="floating-overlay"
    data-slot="overlay"
    :data-state="model ? 'open' : 'closed'"
    :style="{
      '--transitionDuration': `${props.transitionDuration ?? 180}ms`,
      '--zIndex': zIndex,
    }"
  />
</template>
