<script setup lang="ts" vapor>
// Constants
import { BUTTON_PRESET } from '../Button/constants/button-preset.constant'

type IProps = {
  absolute?: boolean
}

defineProps<IProps>()

// White on the theme-independent neutral grey: the dark archived look, readable (10:1) in both themes
const ui = { base: 'h-8 border-neutral bg-neutral text-white' }
</script>

<template>
  <Chip
    :icon="BUTTON_PRESET.ARCHIVE.icon"
    :label="$t('general.archived')"
    :ui
    :class="{ 'absolute!': absolute }"
  />
</template>
