import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { createBlock, defineComponent, nextTick, openBlock, shallowRef } from 'vue'

import Selector from './Selector.vue'

const PROPS_PATCH_FLAG = 8

const person = (id: number) => ({ id, name: `Person ${id}` })

/**
 * Renders the Selector as a compiled template does: `initRef` only follows the props listed as dynamic
 */
async function mountSelector(initialProps: Record<string, any>) {
  const props = shallowRef<Record<string, any>>({
    optionLabel: 'name',
    emitKey: true,
    multi: true,
    ...initialProps,
  })

  const wrapper = await mountSuspended(defineComponent({
    setup: () => () => {
      openBlock()

      return createBlock(Selector, props.value, null, PROPS_PATCH_FLAG, Object.keys(props.value))
    },
  }))

  return {
    getLabels: () => wrapper.findAll('.chip').map(chip => chip.text()),
    setProps: async (newProps: Record<string, any>) => {
      props.value = { ...props.value, ...newProps }
      await nextTick()
      await nextTick()
    },
  }
}

describe('selector labels of selected keys', () => {
  it('shows the labels once the options load after an `initialMap` was given', async () => {
    const { getLabels, setProps } = await mountSelector({ modelValue: [1, 2], initialMap: {}, options: [] })

    expect(getLabels()).toEqual(['1', '2'])

    await setProps({ options: [person(1), person(2)] })

    expect(getLabels()).toEqual(['Person 1', 'Person 2'])
  })

  it('does not write the options into the given `initialMap`', async () => {
    const initialMap = { 1: person(1) }
    const { getLabels } = await mountSelector({ modelValue: [1, 2], initialMap, options: [person(2)] })

    expect(getLabels()).toEqual(['Person 1', 'Person 2'])
    expect(initialMap).toEqual({ 1: person(1) })
  })

  it.each([
    ['without an `initialMap`', {}],
    ['with an `initialMap`', { initialMap: { 9: person(9) } }],
  ])('keeps the label when other options replace the selected one, %s', async (_, extraProps) => {
    const { getLabels, setProps } = await mountSelector({ modelValue: [1], options: [person(1)], ...extraProps })

    expect(getLabels()).toEqual(['Person 1'])

    await setProps({ options: [person(2)] })
    await setProps({ modelValue: [1, 2] })

    expect(getLabels()).toEqual(['Person 1', 'Person 2'])
  })
})
