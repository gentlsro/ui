import { mountSuspended } from '@nuxt/test-utils/runtime'
import { type } from 'arktype'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { computed, defineComponent, effectScope, h, nextTick, ref } from 'vue'
import { z } from 'zod'
import FileInput from '../../app/components/Inputs/FileInput/FileInput.vue'
import FileInputSimple from '../../app/components/Inputs/FileInput/FileInputSimple.vue'
import TableLayoutSaveDialog from '../../app/components/Table/TableLayoutSaveDialog.vue'
import { useArk } from '../../app/composables/useArk'
import { useZod } from '../../app/composables/useZod'
import { useValidationResult } from '../../app/composables/useValidationResult'
import TextInput from '../../app/components/Inputs/TextInput/TextInput.vue'

async function setup<T>(create: () => T) {
  let api!: T
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      api = create()

      return () => h('div')
    },
  }))
  onTestFinished(() => wrapper.unmount())

  return api
}

describe.each(['Zod', 'ArkType'])('%s validation', engine => {
  const zod = engine === 'Zod'

  it('unwraps nested refs before a coercion or predicate tests truthiness', async () => {
    const checked = ref(false)
    const state = { data: { checked } }
    const form = await setup(() => zod
      ? useZod({ state, schema: z.object({ data: z.object({ checked: z.coerce.boolean().refine(Boolean) }) }) })
      : useArk({ state, schema: type({ data: { checked: type('unknown').narrow(value => !!value) } }) }))

    for (const value of [false, true, false]) {
      checked.value = value
      expect(form.validate().isValid).toBe(value)
    }
  })

  it('validates falsy roots including refs, computed values and getters', async () => {
    const values = ['', 0, false, null, undefined]
    const results = await setup(() => values.flatMap(value => {
      return [value, ref(value), computed(() => value), () => value].map((state, index) => {
        const scope = `${value}-${index}`

        return zod
          ? useZod({ scope, state, schema: z.unknown().refine(Boolean) })
          : useArk({ scope, state, schema: type('unknown').narrow(value => !!value) })
      })
    }))
    expect(results.map(result => result.validate().isValid)).toEqual(Array.from({ length: 20 }).fill(false))
  })

  it('replaces reactive schemas and cleans up when a nested effect stops', async () => {
    const active = ref(false)
    const scope = effectScope()
    const { group, owner } = await setup(() => {
      const group = useValidationResult()
      const state = { name: '' }
      const owner = scope.run(() => zod
        ? useZod({ state, schema: computed(() => active.value ? z.object({ name: z.string().min(1) }) : undefined) })
        : useArk({ state, schema: computed(() => active.value ? type({ name: 'string > 0' }) : undefined) }))

      return { group, owner }
    })
    expect(group.validate().isValid).toBe(true)
    active.value = true
    expect(owner?.validate().isValid).toBe(false)
    scope.stop()
    expect(group.validate().isValid).toBe(true)
    expect(group.validation.getMeta('name').errors).toEqual([])
  })

  it('isolates sibling owners and remounts with hidden errors', async () => {
    const visible = ref(true)
    const order = ref(['first', 'second'])
    const Owner = defineComponent({
      props: { id: { type: String, required: true } },
      setup(props) {
        const state = { name: props.id === 'first' ? '' : 'Ada' }
        if (zod) {
          useZod({ state, schema: z.object({ name: z.string().min(1) }) })
        } else {
          useArk({ state, schema: type({ name: 'string > 0' }) })
        }

        return () => h(TextInput, { validationPath: 'name', name: props.id })
      },
    })
    let group!: ReturnType<typeof useValidationResult>
    const host = await mountSuspended(defineComponent({
      setup() {
        group = useValidationResult()

        return () => h('div', visible.value ? order.value.map(id => h(Owner, { key: id, id })) : [])
      },
    }))
    onTestFinished(() => host.unmount())
    for (const ids of [['first', 'second'], ['second', 'first']]) {
      order.value = ids
      visible.value = true
      await nextTick()
      expect(host.find('[role="alert"]').exists()).toBe(false)
      expect(group.validate().isValid).toBe(false)
      await nextTick()
      expect(host.findAll('[aria-invalid="true"]').map(input => input.attributes('name'))).toEqual(['first'])
      visible.value = false
      await nextTick()
      expect(group.validation.getMeta().errors).toHaveLength(0)
    }
  })
})

it('does not invoke callbacks rejected by a user-defined ArkType predicate', async () => {
  const callback = vi.fn(() => 'unexpected')
  const schema = type({ fn: type('unknown').narrow(value => typeof value === 'string') })
  const owner = await setup(() => useArk({ state: { fn: callback }, schema }))
  expect(owner.validate().isValid).toBe(false)
  expect(callback).not.toHaveBeenCalled()
})

it('infers Zod input presence without executing default factories or refinements', async () => {
  const factory = vi.fn(() => 'default')
  const schema = z.object({ name: z.coerce.string(), nick: z.string().default(factory) }).transform(data => data)
  const owner = await setup(() => useZod({ state: { name: 'Ada', nick: 'A' }, schema }))
  expect(owner.validation.getMeta('name').isRequired).toBe(true)
  expect(owner.validation.getMeta('nick').isRequired).toBe(false)
  expect(factory).not.toHaveBeenCalled()
})

describe.each(['Zod', 'ArkType'])('%s validation boundaries', engine => {
  const zod = engine === 'Zod'

  it('never returns a cached success after a transform throws', async () => {
    const state = ref('ok')
    function transform(value: string) {
      if (value === 'bad') {
        throw new Error('Rejected input')
      }

      return value
    }
    const form = await setup(() => zod
      ? useZod({ state, schema: z.string().transform(transform) })
      : useArk({ state, schema: type('string').pipe(transform) }))
    expect(form.validate().isValid).toBe(true)
    state.value = 'bad'
    expect(() => form.validate()).toThrow('Rejected input')
    expect(() => form.validation.validate()).toThrow('Rejected input')
    expect(() => form.validation.getMeta()).toThrow('Rejected input')
    state.value = 'valid'
    expect(form.validate().isValid).toBe(true)
  })

  it('keeps suspended owners isolated from invalid siblings', async () => {
    const active = ref(true)
    const Sibling = defineComponent({
      props: { first: Boolean },
      setup(props) {
        const state = { name: props.first ? '' : 'Ada' }
        if (zod) {
          useZod({ state, schema: computed(() => props.first || active.value ? z.object({ name: z.string().min(1) }) : undefined) })
        } else {
          useArk({ state, schema: computed(() => props.first || active.value ? type({ name: 'string > 0' }) : undefined) })
        }

        return () => h(TextInput, { validationPath: 'name', label: 'Name' })
      },
    })
    let group!: ReturnType<typeof useValidationResult>
    const host = await mountSuspended(defineComponent({
      setup() {
        group = useValidationResult()

        return () => h('div', [h(Sibling, { first: true }), h(Sibling)])
      },
    }))
    onTestFinished(() => host.unmount())
    expect(group.validate().isValid).toBe(false)
    for (const enabled of [true, false, true]) {
      active.value = enabled
      await nextTick()
      expect(host.findAll('[role="alert"]')).toHaveLength(1)
      expect(host.findAll('[data-slot="label"][data-required]')).toHaveLength(enabled ? 2 : 1)
    }
  })
})

it.each([FileInput, FileInputSimple])('shows and clears file member errors on %s', async component => {
  const files = ref([{ name: '' }])
  const host = await mountSuspended(defineComponent({
    setup() {
      useZod({
        state: { files },
        schema: z.object({ files: z.array(z.object({ name: z.string().min(1, 'Name required') })) }),
        immediate: true,
      })

      return () => h(component, { validationPath: 'files', label: 'Files' })
    },
  }))
  onTestFinished(() => host.unmount())
  expect(host.get('[role="alert"]').text()).toBe('Name required')
  files.value = [{ name: 'profile.txt' }]
  await nextTick()
  expect(host.find('[role="alert"]').exists()).toBe(false)
})

it('separates two mounted Table layout dialogs under one form provider', async () => {
  let parent!: ReturnType<typeof useValidationResult>
  const host = await mountSuspended(defineComponent({
    setup() {
      parent = useValidationResult()

      return () => h('div', [
        h(TableLayoutSaveDialog, { search: 'Saved view' }),
        h(TableLayoutSaveDialog, { search: '' }),
      ])
    },
  }))
  onTestFinished(() => host.unmount())
  const scopes = Object.values(parent.errorsStructure.value.byScope)
  expect(scopes.map(errors => errors.length).sort()).toEqual([0, 1])
  expect(scopes.flat().map(error => error.$path)).toEqual(['name'])
})
