import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref, shallowRef } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { usePivotStore } from './pivot.store'
import { PivotItem } from '../models/pivot-item.model'

type Sale = {
  region: string
  city: string
  channel: string
  product: string
  revenue: number
}

const LOCATIONS = [['EMEA', 'Prague'], ['EMEA', 'Berlin'], ['AMER', 'Austin'], ['APAC', 'Tokyo']] as const

const SALES: Sale[] = LOCATIONS.flatMap(([region, city], index) => ['Cloud', 'Support'].map(product => ({
  region,
  city,
  channel: index % 2 ? 'Direct' : 'Partner',
  product,
  revenue: 100 + index,
})))

function createItems(rowFields: Array<keyof Sale>) {
  return (['region', 'city', 'channel', 'product'] as const).map(field => new PivotItem<Sale>({
    field,
    label: field,
    dataType: 'string',
    usage: rowFields.includes(field)
      ? { row: { index: rowFields.indexOf(field) } }
      : field === 'product' ? { column: { index: 0 } } : {},
  })).concat(new PivotItem<Sale>({
    field: 'revenue',
    label: 'Revenue',
    dataType: 'number',
    usage: { value: [{ id: 'revenue-sum', index: 0, summaryType: 'SUM' as SummaryEnum }] },
  }))
}

// Every layout raises the performance warning
const ALWAYS_WARN = { outputRowWarningThreshold: 1 }

async function mountStore(options: { performance?: { outputRowWarningThreshold: number } } = {}) {
  const items = shallowRef(createItems(['region', 'city']))
  const data = shallowRef<Sale[]>(SALES)
  const config = ref({})
  const updates: string[] = []
  let store!: ReturnType<typeof usePivotStore<Sale>>

  const Owner = defineComponent({
    props: ['data', 'items', 'config', 'performance', 'collapseConfig'],
    emits: ['update:items', 'update:config'],
    setup(props) {
      store = usePivotStore<Sale>({ props: props as never })

      return () => h('span')
    },
  })
  const Parent = defineComponent({
    setup() {
      return () => h(Owner, {
        'data': data.value,
        'items': items.value,
        'config': config.value,
        'performance': options.performance,
        'collapseConfig': { expandedLevelOnInit: 1 },
        'onUpdate:items': (value: PivotItem<Sale>[]) => {
          updates.push('items')
          items.value = value
        },
        'onUpdate:config': (value: object) => {
          updates.push('config')
          config.value = value
        },
      })
    },
  })
  const wrapper = await mountSuspended(Parent)

  await store.initialization

  return { wrapper, store, updates, data, items }
}

function draftWithChannel() {
  return { items: createItems(['region', 'city', 'channel']), config: {} }
}

describe('pivot store configuration preview', () => {
  it('cancelling after a new row hierarchy brings back the collapsed groups', async () => {
    const { wrapper, store } = await mountStore()

    try {
      const groupId = store.data.value[0]!.groupIds[0]!

      store.toggleGroupCollapse(groupId)
      await store.previewConfiguration(draftWithChannel())
      // The new hierarchy starts from its initial collapse (cities collapsed below level 1)
      expect(store.rows.value).toHaveLength(3)

      expect(await store.discardPreview()).toBe(true)
      expect(store.rows.value).toHaveLength(2)
      expect([...store.state.value.collapsedGroupIds]).toEqual([groupId])
    } finally {
      wrapper.unmount()
    }
  })

  it('keeps the applied models and the groups to restore while a restore still runs', async () => {
    const { wrapper, store } = await mountStore()

    try {
      const groupId = store.data.value[0]!.groupIds[0]!

      store.toggleGroupCollapse(groupId)
      await store.previewConfiguration(draftWithChannel())

      // An over-budget restore continues asynchronously, after its warning
      store.performance.value = ALWAYS_WARN
      const restore = store.discardPreview()

      expect(store.rows.value).toHaveLength(3)
      expect(store.appliedItems.value.filter(item => item.usage.row)).toHaveLength(2)

      // The drawer reopens and previews again before the restore finished
      store.performance.value = undefined
      await store.previewConfiguration(draftWithChannel())
      expect(await restore).toBe(false)

      expect(await store.discardPreview()).toBe(true)
      expect([...store.state.value.collapsedGroupIds]).toEqual([groupId])
    } finally {
      wrapper.unmount()
    }
  })

  it('writes from the Pivot during a preview change the preview, not the models', async () => {
    const { wrapper, store, updates } = await mountStore()

    try {
      await store.previewConfiguration(draftWithChannel())

      store.items.value = [...store.items.value]
      store.updateConfig({ useEmptyRow: true })

      expect(updates).toEqual([])
      expect(store.config.value?.useEmptyRow).toBe(true)

      await store.discardPreview()
      expect(store.config.value?.useEmptyRow).toBeUndefined()
      expect(store.appliedItems.value.filter(item => item.usage.row)).toHaveLength(2)
    } finally {
      wrapper.unmount()
    }
  })

  it('cancelling does not build an applied layout whose performance warning was declined', async () => {
    const { wrapper, store } = await mountStore({ performance: ALWAYS_WARN })

    try {
      expect(store.performanceWarning.value).toBeDefined()
      store.returnToConfiguration()
      expect(store.hasTransformResult.value).toBe(false)

      store.performance.value = undefined
      await store.previewConfiguration(draftWithChannel())
      expect(store.hasTransformResult.value).toBe(true)

      store.performance.value = ALWAYS_WARN
      expect(await store.discardPreview()).toBe(true)
      await nextTick()

      expect(store.performanceWarning.value).toBeUndefined()
      expect(store.hasTransformResult.value).toBe(false)
      expect(store.data.value).toEqual([])
      expect(store.rows.value).toHaveLength(2)
    } finally {
      wrapper.unmount()
    }
  })

  it('cancelling asks again when the data changed during a preview, and only then', async () => {
    const { wrapper, store, data } = await mountStore()

    try {
      await store.previewConfiguration(draftWithChannel())

      // Much larger data replaces the source while the preview shows
      data.value = Array.from<Sale[]>({ length: 20 }).fill(SALES).flat()
      await vi.waitFor(() => expect(store.isTransforming.value).toBe(false))
      store.performance.value = ALWAYS_WARN

      const restore = store.discardPreview()

      await vi.waitFor(() => expect(store.performanceWarning.value).toBeDefined())
      store.continueTransform()
      expect(await restore).toBe(true)
      expect(store.rows.value).toHaveLength(2)

      // The applied layout rendered with this data: a later Cancel restores it without asking
      store.performance.value = undefined
      await store.previewConfiguration(draftWithChannel())
      store.performance.value = ALWAYS_WARN
      expect(await store.discardPreview()).toBe(true)
      expect(store.performanceWarning.value).toBeUndefined()
    } finally {
      wrapper.unmount()
    }
  })

  it('declining the warning of a restore with new data shows the applied models without rows', async () => {
    const { wrapper, store, data } = await mountStore()

    try {
      await store.previewConfiguration(draftWithChannel())
      data.value = [...SALES]
      await vi.waitFor(() => expect(store.isTransforming.value).toBe(false))
      store.performance.value = ALWAYS_WARN

      const restore = store.discardPreview()

      await vi.waitFor(() => expect(store.performanceWarning.value).toBeDefined())
      store.returnToConfiguration()
      expect(await restore).toBe(false)
      expect(store.hasTransformResult.value).toBe(false)
      expect(store.appliedItems.value.filter(item => item.usage.row)).toHaveLength(2)
    } finally {
      wrapper.unmount()
    }
  })

  it('drops a transform whose change is taken back while it runs', async () => {
    const { wrapper, store, items } = await mountStore()

    try {
      const shown = store.data.value
      const before = items.value

      // An over-budget transform waits for a decision, as one in the worker waits for its result
      store.performance.value = ALWAYS_WARN
      items.value = createItems(['region', 'channel'])
      await vi.waitFor(() => expect(store.performanceWarning.value).toBeDefined())

      items.value = before
      await vi.waitFor(() => expect(store.isTransforming.value).toBe(false))
      expect(store.performanceWarning.value).toBeUndefined()

      // Its result does not land any more
      store.continueTransform()
      await nextTick()
      expect(store.data.value).toBe(shown)

      // What is shown still counts as rendered: Cancel restores it without asking
      store.performance.value = undefined
      await store.previewConfiguration(draftWithChannel())
      store.performance.value = ALWAYS_WARN
      expect(await store.discardPreview()).toBe(true)
    } finally {
      wrapper.unmount()
    }
  })

  it('a disposed store does not restore', async () => {
    const { wrapper, store } = await mountStore()

    await store.previewConfiguration(draftWithChannel())
    wrapper.unmount()

    expect(await store.discardPreview()).toBe(false)
    expect(store.isTransforming.value).toBe(false)
  })
})
