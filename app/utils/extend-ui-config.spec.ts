import { computed, reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { extendUIConfig } from './extend-ui-config'
import { extendNestedComponentProps } from './extend-nested-component-props'
import { getComponentMergedProps, getComponentProps } from './get-component-props'
import { mergeProp } from '../config/merge-prop'

describe('component configuration', () => {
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
})
