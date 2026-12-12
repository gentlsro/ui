import { describe, expect, it } from 'vitest'

import { listFetchData } from './list-fetch-data'

describe('listFetchData', () => {
  it('ignores abort rejections but propagates failures of the active request', async () => {
    const controller = new AbortController()
    const fetch = () => listFetchData({
      fn: async fnc => fnc(() => controller),
      loadData: {
        fnc: async () => {
          throw new Error('Request failed')
        },
      },
      items: [],
    })
    await expect(fetch()).rejects.toThrow('Request failed')
    controller.abort()
    await expect(fetch()).resolves.toBeUndefined()
  })

  it('ignores a superseded request that swallowed its abort', async () => {
    const controller = new AbortController()

    const result = await listFetchData({
      fn: async fnc => fnc(() => controller),
      loadData: {
        fnc: async () => {
          controller.abort()
        },
      } as any,
      items: [{ id: 1 }],
    })

    expect(result).toBeUndefined()
  })
})
