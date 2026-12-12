import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import { tableBuildUrlQuery } from './table-navigate'
import { tableTrackNavigation } from './table-track-navigation'

function createTestRouter() {
  const component = { render: () => null }

  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/list', component },
      { path: '/create', component },
    ],
  })
}

function flush() {
  return new Promise(resolve => setTimeout(resolve, 0))
}

function createDeferred() {
  let resolve!: () => void
  const promise = new Promise<void>(res => resolve = res)

  return { promise, resolve }
}

describe('tableBuildUrlQuery', () => {
  it('merges the table params into the live query without dropping foreign params', () => {
    const query = tableBuildUrlQuery({
      columns: [{ field: 'name' }],
      currentQuery: { statementId: '42', tags: ['a', 'b'], take: '10', select: 'old', name: 'x' },
      queryParams: new URLSearchParams('select=name,amount&take=25&skip=0'),
    })

    expect(query).toEqual({
      statementId: '42',
      tags: ['a', 'b'],
      select: 'name,amount',
      take: '25',
      skip: '0',
    })
  })
})

describe('tableTrackNavigation', () => {
  it('keeps waiting when a newer navigation replaces the pending one', async () => {
    const router = createTestRouter()
    await router.push('/list')

    const tracker = tableTrackNavigation(router)
    const guard = createDeferred()
    const removeGuard = router.beforeEach(to => to.query.slow ? guard.promise : undefined)

    const first = router.push('/list?first=1')
    const second = router.push('/create?slow=1')
    await first

    expect(tracker.isPending()).toBe(true)

    guard.resolve()
    await second
    removeGuard()

    expect(tracker.isPending()).toBe(false)
  })

  it('settles when a duplicate navigation cancels the pending one', async () => {
    const router = createTestRouter()
    await router.push('/list')

    const tracker = tableTrackNavigation(router)
    const guard = createDeferred()
    const removeGuard = router.beforeEach(to => to.path === '/create' ? guard.promise : undefined)

    const pending = router.push('/create')
    await flush()

    // Never runs its guards, so the tracker only sees it fail as a duplicate
    await router.push('/list')

    guard.resolve()
    await pending
    removeGuard()

    expect(tracker.isPending()).toBe(false)
    expect(router.currentRoute.value.path).toBe('/list')
  })
})
