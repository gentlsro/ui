<script setup lang="ts" vapor>
// Types
import type { IValueFormatterProps } from '../ValueFormatter/types/value-formatter-props.type'

type IMiniCardHistoryProps = {
  /**
   * The MiniCard's value formatter props, used to format the original value the same way as the shown one
   */
  formatterProps: Omit<IValueFormatterProps, 'ui'>

  /**
   * The value before the change
   */
  originalValue: unknown

  /**
   * The changed value, already formatted as the card shows it
   */
  shownValue: unknown

  /**
   * Shown in place of an empty value
   */
  emptyValueString?: string
}

const props = defineProps<IMiniCardHistoryProps>()

function getShownValue(val: unknown) {
  if (isNil(val) || val === '' || (Array.isArray(val) && val.length === 0)) {
    return props.emptyValueString
  }

  return val
}
</script>

<template>
  <span
    data-slot="history"
    class="inline-block rounded-full bg-purple-500 align-middle dark:bg-purple-600"
  >
    <Menu
      no-uplift
      :ui="{ content: 'p-0' }"
    >
      <template #trigger="{ props: triggerProps }">
        <Btn
          size="xs"
          round
          icon="i-solar:history-outline h-5! w-5!"
          :aria-label="$t('miniCard.valueChanged')"
          class="text-white"
          no-dim
          v-bind="triggerProps"
        />
      </template>

      <div class="flex max-w-80 min-w-56 flex-col">
        <div class="flex items-center gap-1.5 border-b border-ca px-3 py-2 text-xs font-semibold tracking-wide text-muted uppercase">
          <span class="i-solar:history-outline size-4 text-purple-500 dark:text-purple-400" />
          {{ $t('miniCard.valueChanged') }}
        </div>

        <dl class="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-2 px-3 py-2.5">
          <dt class="text-xs text-muted">
            {{ $t('miniCard.originalValue') }}
          </dt>
          <dd
            data-slot="original-value"
            class="text-sm wrap-break-word whitespace-pre-line text-muted line-through"
          >
            <!-- The original value alone: the card's previous value is not part of this change -->
            <ValueFormatter
              v-bind="formatterProps"
              :value="originalValue"
              :previous-value="undefined"
            >
              <template #default="{ val }">
                {{ getShownValue(val) }}
              </template>
            </ValueFormatter>
          </dd>

          <dt class="text-xs text-muted">
            {{ $t('miniCard.newValue') }}
          </dt>
          <dd
            data-slot="new-value"
            class="text-sm font-semibold wrap-break-word whitespace-pre-line text-purple-600 dark:text-purple-400"
          >
            {{ shownValue }}
          </dd>
        </dl>
      </div>
    </Menu>
  </span>
</template>
