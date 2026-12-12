// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { createComponent } from './create-component'

describe('functional component descriptors', () => {
  it('distinguishes a zero-argument functional component from a resolver', () => {
    const component = () => h('em', 'Amount')
    const factory = vi.fn(() => component)
    expect(createComponent({ component, functional: true }).component).toBe(component)
    expect(createComponent({ component: factory })?.component).toBe(component)
    expect(factory).toHaveBeenCalledOnce()
  })
})
