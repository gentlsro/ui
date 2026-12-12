<script setup lang="ts">
// Types
import type { IInputWrapperProps } from '../InputWrapper/types/input-wrapper-props.type'

// Theme
import { queryBuilderTheme } from './query-builder.theme'

type IProps = {
  modelValue?: boolean | string
  noDelete?: boolean
  readonly?: boolean
  validation?: IInputWrapperProps['validation']
}

const props = defineProps<IProps>()
defineEmits<{
  (e: 'remove:item'): void
}>()

// Theme (also used outside a builder, so the theme's own classes)
const theme = queryBuilderTheme()
const classes = {
  base: theme.booleanInput(),
  yes: theme.booleanYes(),
  no: theme.booleanNo(),
  remove: theme.booleanRemove(),
}

const errorId = useId()
const errors = computed(() => props.validation?.isValidationVisible ? props.validation.messages : undefined)

// Layout
const model = defineModel<boolean | string>()
const isPositive = computed(() => model.value === true || model.value === 'true')
const isNegative = computed(() => model.value === false || model.value === 'false')
</script>

<template>
  <div
    data-slot="boolean-input"
    class="qb-boolean-input"
    :class="classes.base"
    role="group"
    :aria-invalid="errors?.length ? 'true' : undefined"
    :aria-describedby="errors?.length ? errorId : undefined"
    :tabindex="errors?.length ? -1 : undefined"
  >
    <Btn
      size="sm"
      no-uppercase
      no-dim
      :class="classes.yes"
      :label="$t('general.yes')"
      :disabled="!!readonly"
      :aria-pressed="isPositive"
      @click="model = true"
    />
    <Btn
      size="sm"
      no-uppercase
      no-dim
      :class="classes.no"
      :label="$t('general.no')"
      :disabled="!!readonly"
      :aria-pressed="isNegative"
      @click="model = false"
    />

    <!-- Remove -->
    <Btn
      v-if="!noDelete"
      size="sm"
      preset="TRASH"
      :aria-label="$t('general.remove')"
      no-dim
      :class="classes.remove"
      @mousedown.stop
      @click.stop.prevent="$emit('remove:item')"
    />
    <div
      v-if="errors?.length"
      class="basis-full"
    >
      <InputErrorContainer
        :id="errorId"
        :errors
        class="text-xs text-danger-ink"
      />
    </div>
  </div>
</template>
