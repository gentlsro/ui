<script setup lang="ts" vapor>
// Types
import type { IMenuProps } from './types/menu-props.type'
import type { IMenuUi } from './menu.theme'

// Store
import { useMenuStore } from './store/menu.store'

type IProps = Pick<IMenuProps, 'noClose'> & {
  /** The Menu's parts, already merged over its theme */
  ui: Required<Pick<IMenuUi, 'header' | 'title' | 'close'>>
  hide: (force?: boolean) => void
}

defineProps<IProps>()

const element = useTemplateRef<HTMLDivElement>('element')
defineExpose({ element })

// Store
const { title } = useMenuStore()
</script>

<template>
  <div
    ref="element"
    data-slot="header"
    :class="ui.header"
  >
    <!-- Title -->
    <slot
      v-if="$slots.title || $slots.header || title"
      name="title"
      :hide="hide"
    >
      <h6
        data-slot="title"
        :class="ui.title"
      >
        {{ title }}
      </h6>
    </slot>

    <slot name="header-right" />

    <!-- Close -->
    <Btn
      v-if="!noClose"
      preset="CLOSE"
      :aria-label="$t('general.close')"
      size="xm"
      data-slot="close"
      :ui="{ containerClass: ({ defaults }) => `${defaults.all} ${ui.close}` }"
      @click="hide()"
    />
  </div>
</template>
