<script setup lang="ts" vapor>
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
  <Collapse
    :model-value="!!errors?.length"
    :floating="!errorTakesSpace"
    class="z-(--zMenu)"
    :ui="{
      contentClass: ({ defaults }) => `${defaults.base} ${defaults.floating}`,
      contentInnerClass: () => 'px-1',
    }"
  >
    <!-- Text, not HTML: a message can quote what was typed or what a server sent -->
    <div
      v-bind="$attrs"
      data-slot="error"
      role="alert"
    >
      <span
        class="i-ci:error mr-2 inline-block size-4 align-text-bottom"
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
  </Collapse>
</template>
