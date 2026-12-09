<script setup lang="ts" vapor>
// Types
import type { ITableGroupLine } from './functions/table-group-model'

// Store
import { useTableStore } from './stores/table.store'

// Server grouping's line under an open group (as gentl-solid's `table-group-more.tsx`): "Loading 2024…" while its
// groups or rows load, the failure with Retry, or "Load more · 312 left" while a group at the last level has rows not
// loaded. A row in the row view (one cell as wide as the body), a list item in the card view. Not an arrow-key stop:
// its button is in the tab order.

type IProps = {
  line: Extract<ITableGroupLine, { kind: 'more' }>
  /** The line's index among the body's lines */
  index: number
}

const props = defineProps<IProps>()

const {
  classes,
  isCardView,
  hasTableRoles,
  isGrid,
  gridColCount,
  gridFirstRowIndex,
  detailOffsetBefore,
  loadMoreGroup,
  retryGroup,
} = useTableStore()

const { currentLocaleCode } = useLocale()

const loadMoreLabel = computed(() => {
  return props.line.left == null
    ? $t('table.groupLoadMoreRows')
    : $t('table.groupLoadMore', { n: new Intl.NumberFormat(currentLocaleCode.value).format(props.line.left) })
})
</script>

<template>
  <div
    v-bind="$attrs"
    :role="isCardView ? 'listitem' : (hasTableRoles ? 'row' : undefined)"
    :class="isCardView ? undefined : 'flex'"
    data-kind="more"
    :aria-rowindex="!isCardView && hasTableRoles ? gridFirstRowIndex + index + detailOffsetBefore(index) : undefined"
    :aria-level="!isCardView && hasTableRoles && isGrid ? line.group.level + 1 : undefined"
    :aria-busy="line.status === 'loading' ? 'true' : undefined"
  >
    <div
      data-slot="group-more"
      :class="classes.groupMore"
      :data-status="line.status"
      :data-group-id="line.group.id"
      :style="{ '--level': line.group.level }"
      :role="!isCardView && hasTableRoles ? (isGrid ? 'gridcell' : 'cell') : undefined"
      :aria-colspan="!isCardView && hasTableRoles ? gridColCount : undefined"
    >
      <template v-if="line.status === 'loading'">
        <LoaderInline class="h-4! w-8!" />
        <span>{{ $t('table.groupLoading', { group: line.group.label }) }}</span>
      </template>

      <template v-else-if="line.status === 'error'">
        <span class="text-danger-ink">{{ $t('table.groupLoadError', { group: line.group.label }) }}</span>
        <Btn
          size="xs"
          no-uppercase
          data-slot="group-retry"
          :label="$t('table.groupRetry')"
          @click="retryGroup(line.group)"
        />
      </template>

      <Btn
        v-else
        size="xs"
        no-uppercase
        data-slot="group-load-more"
        :label="loadMoreLabel"
        @click="loadMoreGroup(line.group)"
      />
    </div>
  </div>
</template>
