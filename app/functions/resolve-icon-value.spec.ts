import { describe, expect, it } from 'vitest'
import { resolveIconValue } from './resolve-icon-value'

describe('resolveIconValue', () => {
  it('supports Vue class arrays and conditional class maps', () => {
    expect(
      resolveIconValue(['i-lucide:home', { 'text-positive': true, 'opacity-0': false }]),
    ).toEqual({
      classes: 'i-lucide:home text-positive',
      name: 'i-lucide:home',
    })
  })

  it('keeps CSS variants in class-only values and beside a canonical icon', () => {
    expect(resolveIconValue(['custom-icon', 'hover:opacity-80', 'md:rotate-90'])).toEqual({
      classes: 'custom-icon hover:opacity-80 md:rotate-90',
    })
    expect(resolveIconValue('hover:opacity-80 lucide:home')).toEqual({
      classes: 'hover:opacity-80',
      name: 'lucide:home',
    })
    expect(resolveIconValue('hover:opacity-80')).toEqual({ classes: 'hover:opacity-80' })
  })
})
