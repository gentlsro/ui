<script setup lang="ts" vapor>
type IProps = {
  delay?: number
  strokeColor?: string
}

withDefaults(defineProps<IProps>(), {
  strokeColor: 'stroke-positive',
})
</script>

<template>
  <div class="size-20">
    <svg
      class="animated-check"
      viewBox="0 0 24 24"
    >
      <path
        d="M4.1 12.7L9 17.6 20.3 6.3"
        fill="none"
        :style="{ animationDelay: `${delay || 0}ms` }"
        :class="strokeColor"
      />
    </svg>
  </div>
</template>

<style lang="scss" scoped>
.animated-check {
  width: 100%;
  height: 100%;
}

.animated-check path {
  fill: none;
  stroke-width: 3;

  stroke-dasharray: 23;
  stroke-dashoffset: 23;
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
