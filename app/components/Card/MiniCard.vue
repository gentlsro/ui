<script setup lang="ts">
// Types
import type { IMiniCardProps } from './types/mini-card-props.type'

// Theme
import { miniCardTheme } from './mini-card.theme'

// Functions
import { useValueFormatterUtils } from '../ValueFormatter/functions/useValueFormatterUtils'

const props = withDefaults(defineProps<IMiniCardProps>(), {
  ...getComponentProps('miniCard'),
})

// Utils
const { getValueFormatterProps } = useValueFormatterUtils()

const mergedProps = computed(() => {
  return getComponentMergedProps('miniCard', props)
})

// Layout
const valueFormatterProps = getValueFormatterProps(props)

const label = computed(() => {
  return typeof props.label === 'function'
    ? props.label()
    : props.label
})

function getShownValue(val: any) {
  if (isNil(val) || val === '' || (Array.isArray(val) && val.length === 0)) {
    return props.emptyValueString
  }

  return val
}

const isModified = computed(() => {
  if (props.originalValue === undefined) {
    return false
  }

  return !isEqual(props.originalValue, props.value)
})

// Styles
const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = miniCardTheme({ bold: !props.noBold, modified: isModified.value })

  return {
    base: theme.base({ class: own?.base }),
    iconContainer: theme.iconContainer({ class: own?.iconContainer }),
    icon: theme.icon({ class: own?.icon }),
    content: theme.content({ class: own?.content }),
    label: theme.label({ class: own?.label }),
    value: theme.value({ class: own?.value }),
    previousValue: theme.previousValue({ class: own?.previousValue }),
  }
})
</script>

<template>
  <div
    data-slot="mini-card"
    :data-modified="isModified || undefined"
    :class="ui.base"
  >
    <div
      v-if="$slots.icon || icon"
      data-slot="icon-container"
      :class="ui.iconContainer"
    >
      <slot name="icon">
        <div
          v-if="icon"
          data-slot="icon"
          :class="[icon, ui.icon]"
        />
      </slot>
    </div>

    <div
      data-slot="content"
      :class="ui.content"
    >
      <slot
        name="label"
        :ui="ui"
      >
        <div
          data-slot="label"
          :class="ui.label"
        >
          {{ label }}
        </div>
      </slot>

      <ValueFormatter v-bind="valueFormatterProps">
        <template #default="{ val }">
          <slot :val="val">
            <!-- Current value -->
            <span
              v-if="!to || !val"
              data-slot="value"
              :data-modified="isModified || undefined"
              :class="ui.value"
            >
              {{ getShownValue(val) }}

              <MiniCardHistory
                v-if="isModified"
                :formatter-props="valueFormatterProps"
                :original-value="originalValue"
                :shown-value="getShownValue(val)"
                :empty-value-string="emptyValueString"
              />
            </span>

            <span
              v-else
              class="inline-flex flex-wrap items-center gap-1"
            >
              <UILink
                :to="typeof to === 'function'
                  ? to({ value, parsedValue: val, label: getShownValue(val) })
                  : to"
                data-slot="value"
                :data-modified="isModified || undefined"
                class="mini-card__link link"
                :navigate-to-options="navigateToOptions"
                :class="ui.value"
              >
                <span class="mini-card__link-label">
                  <span class="i-lucide:link absolute top-[0.1rem] left-0 size-4 min-h-4 min-w-4" />
                  <span class="pl-1">{{ getShownValue(val) }}</span>
                </span>
              </UILink>

              <MiniCardHistory
                v-if="isModified"
                :formatter-props="valueFormatterProps"
                :original-value="originalValue"
                :shown-value="getShownValue(val)"
                :empty-value-string="emptyValueString"
              />
            </span>

            <slot name="value-append" />
          </slot>
        </template>

        <!-- Previous Value -->
        <template
          v-if="previousValue !== undefined"
          #previousValue="{ val }"
        >
          <div class="mt-0.5">
            <span
              v-if="!toPreviousValue || !val"
              data-slot="previous-value"
              :class="ui.previousValue"
            >
              {{ getShownValue(val) }}
            </span>

            <UILink
              v-else
              :to="toPreviousValue"
              data-slot="previous-value"
              class="mini-card__link link"
              :class="ui.previousValue"
            >
              <span class="mini-card__link-label">
                <span class="i-lucide:link absolute top-[0.1rem] left-0 size-4 min-h-4 min-w-4" />
                <span>{{ getShownValue(val) }}</span>
              </span>
            </UILink>
          </div>
        </template>
      </ValueFormatter>
    </div>
  </div>
</template>

<style scoped>
/* A link value: no underline until hovered, then the accent with a 1px line drawn under the text (not the icon) */
.mini-card__link {
  text-decoration: none;
  overflow-wrap: break-word;
  white-space: pre-line;
}

.mini-card__link-label {
  position: relative;

  &::before {
    content: '';
    display: inline-block;
    width: 1rem;
    min-width: 1rem;
  }

  &:hover {
    color: var(--color-primary-ink);
    background-image: linear-gradient(to bottom, transparent calc(100% - 1px), currentColor calc(100% - 1px));
    background-repeat: no-repeat;
  }
}
</style>
