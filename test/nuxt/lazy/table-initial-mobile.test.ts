import { mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { createSSRApp, defineComponent, h, nextTick, provide } from 'vue'
import { renderToString } from 'vue/server-renderer'
import Table from '../../../app/components/Table/Table.vue'
import { TableColumn } from '../../../app/components/Table/models/table-column.model'
import { INITIAL_MOBILE_KEY } from '../../../app/composables/useInitialMobile'

/**
 * Failure modes of a table that starts as cards on a phone (`INITIAL_MOBILE_KEY`):
 * 1. The server renders rows and the client cards, or the other way round: a hydration mismatch.
 * 2. Without the key, or without a `breakpoint`, a table starts as cards.
 * 3. The columns are fitted for cards, which have none; or never, once the table is wide enough for columns.
 * 4. They are fitted again on every change between cards and columns.
 */
const fitColumns = vi.hoisted(() => vi.fn())

vi.mock('../../../app/components/Table/composables/useTableAutoFit', () => ({
  useTableAutoFit: () => ({ fitColumns }),
}))

let resize: (width: number) => Promise<void>

beforeEach(() => {
  fitColumns.mockClear()

  const observers = new Set<{ callback: ResizeObserverCallback, els: Set<Element> }>()

  vi.stubGlobal('ResizeObserver', class {
    entry: { callback: ResizeObserverCallback, els: Set<Element> }

    constructor(callback: ResizeObserverCallback) {
      this.entry = { callback, els: new Set() }
      observers.add(this.entry)
    }

    observe(el: Element) {
      this.entry.els.add(el)
    }

    unobserve(el: Element) {
      this.entry.els.delete(el)
    }

    disconnect() {
      this.entry.els.clear()
    }
  })
  onTestFinished(() => {
    vi.unstubAllGlobals()
  })

  // The table's own size, as its observer reports it; the width is taken over on the next frame
  resize = async width => {
    for (const { callback, els } of observers) {
      const target = [...els].find(el => el.matches('[data-slot="table"]'))

      if (target) {
        callback([{ target, contentRect: { width, height: 400 } } as unknown as ResizeObserverEntry], {} as ResizeObserver)
      }
    }

    await new Promise(resolve => requestAnimationFrame(resolve))
    await nextTick()
    await nextTick()
  }
})

const rows = [{ id: 1, name: 'Ada' }, { id: 2, name: 'Grace' }]

function createHost(isMobile?: boolean, props: Record<string, unknown> = {}) {
  return defineComponent({
    setup() {
      if (isMobile !== undefined) {
        provide(INITIAL_MOBILE_KEY, isMobile)
      }

      return () => h(Table, {
        rows,
        columns: [new TableColumn({ field: 'name', label: 'Name' }), new TableColumn({ field: 'id', label: 'Id' })],
        rowKey: 'id',
        breakpoint: 640,
        ...props,
      } as any)
    },
  })
}

function createApp(isMobile?: boolean, props?: Record<string, unknown>) {
  const app = createSSRApp(createHost(isMobile, props))
  const { vueApp } = useNuxtApp()

  Object.assign(app.config.globalProperties, vueApp.config.globalProperties)
  Object.assign(app._context.components, vueApp._context.components)
  Object.assign(app._context.directives, vueApp._context.directives)
  Object.setPrototypeOf(app._context.provides, vueApp._context.provides)
  // (vue-i18n finds its instance through the app)
  Object.assign(app, { __VUE_I18N_SYMBOL__: (vueApp as any).__VUE_I18N_SYMBOL__ })

  return app
}

async function mountTable(isMobile?: boolean, props?: Record<string, unknown>) {
  const wrapper = await mountSuspended(createHost(isMobile, props), { attachTo: document.body })

  onTestFinished(() => wrapper.unmount())
  await nextTick()

  return wrapper
}

const countRows = (root: ParentNode, view: 'card' | 'row') => root.querySelectorAll(`[data-slot="row"][data-view="${view}"]`).length

describe('the first render of a Table', () => {
  it.each([
    ['cards on a phone', true, {}, 'card'],
    ['rows elsewhere', false, {}, 'row'],
    ['rows without the key', undefined, {}, 'row'],
    ['rows on a phone when the table has no breakpoint', true, { breakpoint: 0 }, 'row'],
  ] as const)('shows %s, the same on the server and the client', async (_name, isMobile, props, view) => {
    const container = document.createElement('div')
    const mismatch = vi.spyOn(console, 'error')
    const warn = vi.spyOn(console, 'warn')

    document.body.append(container)
    container.innerHTML = await renderToString(createApp(isMobile, props))

    const server = [...container.querySelectorAll('[data-slot="row"]')].map(row => row.textContent)

    expect(countRows(container, view)).toBe(rows.length)
    expect(countRows(container, view === 'card' ? 'row' : 'card')).toBe(0)

    const app = createApp(isMobile, props)

    app.mount(container)
    onTestFinished(() => {
      app.unmount()
      container.remove()
      vi.restoreAllMocks()
    })
    expect([...container.querySelectorAll('[data-slot="row"]')].map(row => row.textContent)).toEqual(server)
    expect(countRows(container, view)).toBe(rows.length)

    await nextTick()

    const messages = [...mismatch.mock.calls, ...warn.mock.calls].flat().map(String)

    expect(messages.filter(message => /hydrat|mismatch/i.test(message))).toEqual([])
  })
})

describe('the column widths of a Table', () => {
  it('are fitted at once in rows', async () => {
    await mountTable()
    expect(fitColumns).toHaveBeenCalledOnce()

    await resize(1200)
    expect(fitColumns).toHaveBeenCalledOnce()
  })

  it.each([
    ['rows given as they are', {}],
    ['loaded rows', { loadData: { fnc: async () => ({ data: rows, count: rows.length }), immediate: true } }],
  ])('wait while a phone shows cards, then are fitted once (%s)', async (_name, props) => {
    const wrapper = await mountTable(true, props)

    await vi.waitFor(() => expect(countRows(wrapper.element.parentElement!, 'card')).toBe(rows.length))
    await resize(390)
    expect(countRows(wrapper.element.parentElement!, 'card')).toBe(rows.length)
    expect(fitColumns).not.toHaveBeenCalled()

    await resize(1200)
    expect(countRows(wrapper.element.parentElement!, 'row')).toBe(rows.length)
    expect(fitColumns).toHaveBeenCalledOnce()

    await resize(390)
    await resize(1200)
    expect(fitColumns).toHaveBeenCalledOnce()
  })
})
