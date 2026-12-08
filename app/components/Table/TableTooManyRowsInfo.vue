<script setup lang="ts" vapor>
const tooManyRowsWarningVisible = ref(true)
</script>

<template>
  <div
    v-if="tooManyRowsWarningVisible"
    class="too-many-rows-warning m-1 flex items-center justify-between gap-x-2 rounded-xl bg-danger px-2 text-white"
  >
    <div>
      {{ $t('table.tooManyData') }}
    </div>

    <Btn
      class="my-2"
      :label="$t('general.understood')"
      size="sm"
      @click="tooManyRowsWarningVisible = false"
    />
  </div>
</template>
