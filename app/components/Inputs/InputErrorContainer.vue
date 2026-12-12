<script setup lang="ts">
type IProps = {
  errorTakesSpace?: boolean
  errors?: string[]
}

defineOptions({
  inheritAttrs: false,
})

withDefaults(defineProps<IProps>(), {
  errorTakesSpace: true,
})
</script>

<template>
  <!-- The row grows in from nothing when an error appears (CSS: `@starting-style`; the height only where the browser
       interpolates `auto`). Not taking space, it floats over what follows instead, as in a cell -->
  <div
    v-if="errors?.length"
    class="input-error"
    :class="errorTakesSpace ? 'px-1' : 'absolute inset-x-0 top-full z-(--zMenu) rounded-b-custom bg-surface px-2 shadow-sm'"
    :data-floating="!errorTakesSpace || undefined"
  >
    <!-- Text, not HTML: a message can quote what was typed or what a server sent -->
    <div
      v-bind="$attrs"
      data-slot="error"
      role="alert"
    >
      <span
        class="i-lucide:circle-alert mr-2 inline-block size-4 align-text-bottom"
        aria-hidden="true"
      />
      <span class="align-middle">
        <template
          v-for="(error, index) in errors"
          :key="index"
        >
          <span
            v-if="index"
            aria-hidden="true"
          >&nbsp; | &nbsp;</span>{{ error }}
        </template>
      </span>
    </div>
  </div>
</template>

<style scoped>
.input-error {
  overflow: hidden;
  interpolate-size: allow-keywords;
  transition:
    height 150ms ease,
    opacity 150ms ease;
}

@starting-style {
  .input-error {
    height: 0;
    opacity: 0;
  }
}
</style>
