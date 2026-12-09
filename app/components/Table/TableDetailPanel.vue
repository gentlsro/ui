<script setup lang="ts" vapor>
import { announce } from '@ui-sdk/core'

// Types
import type { ITableRowDetailContext } from './types/table-row-detail.type'

// Store
import { useTableStore } from './stores/table.store'

type IProps = {
  row: IItem
  index: number
  mode: 'row' | 'card'
}

const props = defineProps<IProps>()

defineSlots<{
  default?: (props: ITableRowDetailContext) => any
  loading?: (props: { row: IItem, mode: 'row' | 'card' }) => any
  error?: (props: { row: IItem, error: unknown, retry: () => void }) => any
}>()

const {
  rowKey,
  classes,
  customData,
  detailConfig,
  detailCache,
  detailVersions,
  detailGeneration,
  getDetailId,
  getRowLabel,
  expandRow,
  reloadRowDetail,
} = useTableStore()

const key = computed(() => String(get(props.row, rowKey.value)))
const label = computed(() => $t('table.detailsOf', { row: getRowLabel(props.row, props.index) }))

// `load`'s state: the panel renders the app's content once its data has landed
const status = ref<'loading' | 'ready' | 'error'>(detailConfig.value.load ? 'loading' : 'ready')
const data = shallowRef<unknown>()
const error = shallowRef<unknown>()
let abortController: AbortController | undefined

async function load() {
  abortController?.abort()
  abortController = undefined

  const loadFnc = detailConfig.value.load
  const id = key.value
  const row = props.row

  if (!loadFnc) {
    data.value = undefined
    status.value = 'ready'

    return
  }

  const cached = detailCache.get(id)

  if (cached && (cached.row === row || detailConfig.value.keepMounted)) {
    data.value = cached.value
    status.value = 'ready'

    return
  }

  status.value = 'loading'

  // The server renders the loading state, the client loads
  if (import.meta.server) {
    return
  }

  const controller = new AbortController()
  abortController = controller

  try {
    const value = await loadFnc(row, { signal: controller.signal })

    if (controller.signal.aborted) {
      return
    }

    detailCache.set(id, { row, value })
    data.value = value
    status.value = 'ready'
    announce($t('table.detailsLoaded'))
  } catch (err) {
    if (controller.signal.aborted) {
      return
    }

    error.value = err
    status.value = 'error'
    announce($t('table.detailsError'))
  }
}

watch(
  () => [key.value, props.row, detailVersions.value[key.value], detailGeneration.value],
  load,
  { immediate: true },
)

onScopeDispose(() => abortController?.abort())

const context = computed<ITableRowDetailContext>(() => ({
  row: props.row,
  key: get(props.row, rowKey.value),
  index: props.index,
  mode: props.mode,
  data: data.value,
  reload: () => reloadRowDetail(key.value),
  close: () => expandRow(key.value, false),
  id: getDetailId(key.value),
  customData: customData.value,
}))
</script>

<template>
  <div
    :id="getDetailId(key)"
    role="region"
    :aria-label="label"
    :aria-busy="status === 'loading' ? 'true' : undefined"
    data-slot="detail-region"
    class="min-w-0"
  >
    <template v-if="status === 'loading'">
      <slot
        name="loading"
        :row
        :mode
      >
        <div
          data-slot="detail-skeleton"
          :class="classes.detailSkeleton"
        >
          <div
            role="status"
            class="flex items-center gap-2 text-xs text-subtle"
          >
            <span
              class="size-3 rounded-full border-2 border-line border-t-primary-ink motion-safe:animate-spin"
              aria-hidden="true"
            />
            {{ $t('table.detailsLoading') }}
          </div>
          <div
            class="h-3 w-2/3 rounded-sm bg-hover motion-safe:animate-pulse"
            aria-hidden="true"
          />
          <div
            class="h-3 w-1/2 rounded-sm bg-hover motion-safe:animate-pulse"
            aria-hidden="true"
          />
        </div>
      </slot>
    </template>

    <template v-else-if="status === 'error'">
      <slot
        name="error"
        :row
        :error
        :retry="load"
      >
        <div
          data-slot="detail-error"
          :class="classes.detailError"
        >
          <span>{{ $t('table.detailsError') }}</span>
          <Btn
            size="xs"
            :label="$t('table.retry')"
            @click="load"
          />
        </div>
      </slot>
    </template>

    <div
      v-else
      data-slot="detail-panel"
      :class="classes.detailPanel"
    >
      <slot v-bind="context" />
    </div>
  </div>
</template>
