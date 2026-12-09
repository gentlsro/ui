<script setup lang="ts" vapor>
type IProps = {
  delay?: number
  strokeColor?: string
}

withDefaults(defineProps<IProps>(), {
  strokeColor: 'stroke-danger',
})
</script>

<template>
  <div class="size-20">
    <svg
      class="animated-x"
      viewBox="0 0 24 24"
    >
      <path
        d="M6 6L18 18"
        fill="none"
        :style="{ animationDelay: `${delay || 0}ms` }"
        :class="strokeColor"
      />
      <path
        d="M18 6L6 18"
        fill="none"
        :style="{ animationDelay: `${delay || 0}ms` }"
        :class="strokeColor"
      />
    </svg>
  </div>
</template>

<style lang="scss" scoped>
.animated-x {
  width: 100%;
  height: 100%;
}

.animated-x path {
  fill: none;
  stroke-width: 3;

  stroke-dasharray: 17;
  stroke-dashoffset: 17;
  animation: draw 0.35s linear forwards;
  stroke-linecap: round;
  stroke-linejoin: round;
}

@keyframes draw {
  to {
    stroke-dashoffset: 0;
  }
}
</style>
