import { mount } from '@vue/test-utils'
import ConfigDefaults from '../../test/ConfigDefaults.vue'
import { computed, reactive } from 'vue'
import { assert, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { extendUIConfig } from './extend-ui-config'
import { extendNestedComponentProps } from './extend-nested-component-props'
import { getComponentMergedProps, getComponentProps } from './get-component-props'
import { mergeProp } from '../config/merge-prop'

describe('component configuration', () => {
  it('preserves callbacks for union and function props in compiled Vue defaults', () => {
    const first = mount(ConfigDefaults)
    const second = mount(ConfigDefaults, { props: { itemLabel: 'Override' } })
    expect(first.text()).toBe('Alpha selected')
    expect(second.text()).toBe('Override selected')
    expect(first.props('delay')).not.toBe(second.props('delay'))
    first.unmount()
    second.unmount()
  })

  it('keeps tuple overrides across multiple layers', () => {
    const host = extendUIConfig({ tooltip: { props: { delay: [250, 0] } } })
    const brand = { tooltip: { props: { delay: [450, 50] } } }
    const config = customDefu(host, brand, { tooltip: { props: { delay: [300, 0], mode: 'hover' } } })
    expectTypeOf(config.tooltip.props.delay).toEqualTypeOf<[number, number]>()
    expect(config.tooltip.props).toEqual({ delay: [250, 0], mode: 'hover' })
  })

  it('infers the supplied defaults and allows partial sections', () => {
    const config = extendUIConfig({
      button: { props: { size: 'sm', ui: { base: 'rounded-full', label: 'font-semibold' } } },
      breadcrumbs: { home: { path: () => '/' } },
    })
    expectTypeOf(config.button.props.size).toEqualTypeOf<'sm'>()
    const picked = getComponentProps('button', ['size'])
    expect(Object.keys(picked)).toEqual(['size'])
    expectTypeOf<keyof typeof picked>().toEqualTypeOf<'size'>()
    expect(config.breadcrumbs.home.path()).toBe('/')
  })

  it('rejects misspellings alongside valid keys', () => {
    // @ts-expect-error Unknown section
    extendUIConfig({ button: {}, buton: {} })
    // @ts-expect-error Unknown section option
    extendUIConfig({ button: { props: {}, merges: [] } })
    // @ts-expect-error Unknown prop
    extendUIConfig({ button: { props: { size: 'sm', siez: 'md' } } })
    // @ts-expect-error Unknown theme slot
    extendUIConfig({ button: { props: { ui: { base: 'red', lable: 'blue' } } } })
    // @ts-expect-error Unknown nested section option
    extendUIConfig({ breadcrumbs: { home: { path: '/', lable: 'Home' } } })
    // @ts-expect-error Unknown nested prop
    extendUIConfig({ button: { props: { tooltip: { label: 'Save', lable: 'Save' } } } })
    // @ts-expect-error Invalid merge key
    extendUIConfig({ button: { merge: ['siez'] } })
  })

  it('preserves callbacks and replaces arrays without invoking or spreading them', () => {
    const callback = vi.fn(() => ({ disabled: true }))
    const defaults = getComponentProps('tab')
    expect(getComponentMergedProps('tab', {}).btnProps).toBe(defaults.btnProps)
    expect(getComponentMergedProps('tab', { btnProps: callback }).btnProps).toBe(callback)
    expect(callback).not.toHaveBeenCalled()
    const delay: [number, number] = [50, 0]
    expect(extendNestedComponentProps('tooltip', 'delay', delay)).toBe(delay)
    expect(getComponentProps('tooltip').delay()).toEqual([300, 0])
  })

  it('isolates defaults passed to a custom merge function', () => {
    const delay = extendNestedComponentProps('tooltip', 'delay', [10, 20], {
      mergeFnc(defaults, override) {
        if (defaults && override) {
          defaults[0] = override[0]
        }

        return defaults
      },
    })
    expect(delay).toEqual([10, 0])
    expect(getComponentProps('tooltip').delay()).toEqual([300, 0])
  })

  it('restores a default when a reactive override is deleted', () => {
    const override = reactive<{ label?: string }>({ label: 'custom' })
    const merged = computed(() => mergeProp({ label: 'default' }, override))
    expect(merged.value).toBe(override)
    override.label = undefined
    expect(merged.value).toEqual({ label: 'default' })
    override.label = 'changed'
    expect(merged.value).toBe(override)
    delete override.label
    expect(merged.value).toEqual({ label: 'default' })
  })

  it('isolates inherited fields and only merges one level', () => {
    const defaults = { nested: { a: 1 }, items: ['a'] }
    const override = { nested: { b: 2 } }
    const merged = mergeProp(defaults, override)
    expect(merged).toEqual({ nested: { b: 2 }, items: ['a'] })
    assert(merged && typeof merged === 'object' && 'items' in merged)
    expect(merged.items).not.toBe(defaults.items)
    const full = { ...defaults }
    expect(mergeProp(defaults, full)).toBe(full)
    expect(mergeProp(true, false)).toBe(false)
    expect(mergeProp(defaults, null)).toBeNull()
  })
})
