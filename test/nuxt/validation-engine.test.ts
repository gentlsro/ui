import { mountSuspended } from '@nuxt/test-utils/runtime'
import { type } from 'arktype'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { computed, defineComponent, effectScope, h, nextTick, reactive, ref, shallowRef } from 'vue'
import { z } from 'zod'
import { ComparatorEnum } from '$comparatorEnum'
import { FilterItem } from '#layers/utilities/app/models/filter-item.model'
import FileInput from '../../app/components/Inputs/FileInput/FileInput.vue'
import FileInputSimple from '../../app/components/Inputs/FileInput/FileInputSimple.vue'
import Selector from '../../app/components/Selector/Selector.vue'
import ChipInput from '../../app/components/Inputs/ChipInput/ChipInput.vue'
import { provideQueryValidation } from '../../app/components/QueryBuilder/functions/query-builder-validation'
import { tableSerializeFilters } from '../../app/components/Table/functions/table-serialize-filters'
import QueryBuilder from '../../app/components/QueryBuilder/QueryBuilder.vue'
import TableLayoutSaveDialog from '../../app/components/Table/TableLayoutSaveDialog.vue'
import { TableColumn } from '../../app/components/Table/models/table-column.model'
import type { IQueryBuilderItem } from '../../app/components/QueryBuilder/types/query-builder-item-props.type'
import { useValidation } from '../../app/composables/useValidation'
import TextInput from '../../app/components/Inputs/TextInput/TextInput.vue'
import List from '../../app/components/List/List.vue'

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
      ? useValidation({ state, schema: z.object({ data: z.object({ checked: z.coerce.boolean().refine(Boolean) }) }) })
      : useValidation({ state, schema: type({ data: { checked: type('unknown').narrow(value => !!value) } }) }))

    for (const value of [false, true, false]) {
      checked.value = value
      expect(form.validate().isValid).toBe(value)
    }
  })

  it('unwraps nested refs for strict fields', async () => {
    const city = ref('Prague')
    const state = { address: { city } }
    const form = await setup(() => zod
      ? useValidation({ state, schema: z.object({ address: z.object({ city: z.string().min(1) }) }) })
      : useValidation({ state, schema: type({ address: { city: 'string > 0' } }) }))
    expect(form.validate().isValid).toBe(true)
    city.value = ''
    expect(form.validate().errors[0]?.$path).toBe('address.city')
  })

  it('reads only the fields used by each schema on shared reactive state', async () => {
    const state = reactive({
      left: 'left',
      right: 'right',
      get unrelated(): never {
        throw new Error('Unrelated getter evaluated')
      },
    })
    const left = vi.fn(() => true)
    const right = vi.fn(() => true)
    const forms = await setup(() => zod
      ? [
          useValidation({ state, scope: 'left', schema: z.object({ left: z.string() }).refine(left) }),
          useValidation({ state, scope: 'right', schema: z.object({ right: z.string() }).refine(right) }),
        ]
      : [
          useValidation({ state, scope: 'left', schema: type({ left: 'string' }).narrow(left) }),
          useValidation({ state, scope: 'right', schema: type({ right: 'string' }).narrow(right) }),
        ])
    forms.forEach(form => form.validate())
    state.left = 'changed'
    forms.forEach(form => form.validate())
    expect(left).toHaveBeenCalledTimes(2)
    expect(right).toHaveBeenCalledOnce()
  })

  it('keeps the active ancestor when an optional child schema switches off', async () => {
    const active = ref(false)
    const Child = defineComponent({
      setup() {
        const state = { name: 'ok' }
        if (zod) {
          useValidation({ state, schema: computed(() => active.value ? z.object({ name: z.string().optional() }) : undefined) })
        } else {
          useValidation({ state, schema: computed(() => active.value ? type({ 'name?': 'string' }) : undefined) })
        }

        return () => h(TextInput, { validationPath: 'name', label: 'Name' })
      },
    })
    let group!: ReturnType<typeof useValidation>
    const host = await mountSuspended(defineComponent({
      setup() {
        group = useValidation()
        const state = { name: '' }
        if (zod) {
          useValidation({ state, schema: z.object({ name: z.string().min(1) }) })
        } else {
          useValidation({ state, schema: type({ name: 'string > 0' }) })
        }

        return () => h(Child)
      },
    }))
    onTestFinished(() => host.unmount())
    expect(group.validate().isValid).toBe(false)
    for (const enabled of [false, true, false]) {
      active.value = enabled
      await nextTick()
      expect(host.find('[role="alert"]').exists()).toBe(!enabled)
      expect(host.find('[data-required]').exists()).toBe(!enabled)
    }
  })

  it('keeps required markers stable for a controller and protects cached errors', async () => {
    const name = ref('Ada')
    const { controller, owner } = await setup(() => {
      const controller = useValidation({ schema: undefined })
      const owner = zod
        ? useValidation({ state: { name }, schema: z.object({ name: z.string().min(1) }) })
        : useValidation({ state: { name }, schema: type({ name: 'string > 0' }) })

      return { controller, owner }
    })
    for (const value of ['Ada', '', 'Lin', '']) {
      name.value = value
      expect(controller.validation.getMeta('name', { local: false }).isRequired).toBe(true)
      expect(controller.validation.getMeta().errors.length).toBe(value ? 0 : 1)
    }
    owner.validation.getMeta().errors.splice(0)
    expect(owner.validate().isValid).toBe(false)
    owner.errorsStructure.value.byScopeByComponentName.base?.[owner.componentName]?.splice(0)
    expect(owner.validate().isValid).toBe(false)
  })

  it('handles object getters without calling domain callbacks', async () => {
    const fn = vi.fn(() => 'domain')
    const state = { address: () => ({ city: 'Prague' }), fn }
    const owner = await setup(() => zod
      ? useValidation({ state, schema: z.object({ address: z.object({ city: z.string() }), fn: z.function() }) })
      : useValidation({ state, schema: type({ address: { city: 'string' }, fn: 'Function' }) }))
    expect(owner.validate().isValid).toBe(true)
    const callback = await setup(() => zod
      ? useValidation({ state: fn, schema: z.function() })
      : useValidation({ state: fn, schema: type('Function') }))
    expect(callback.validate().isValid).toBe(true)
    expect(fn).not.toHaveBeenCalled()
  })

  it('validates falsy roots including refs, computed values and getters', async () => {
    const values = ['', 0, false, null, undefined]
    const results = await setup(() => values.flatMap(value => {
      return [value, ref(value), computed(() => value), () => value].map((state, index) => {
        const scope = `${value}-${index}`

        return zod
          ? useValidation({ scope, state, schema: z.unknown().refine(Boolean) })
          : useValidation({ scope, state, schema: type('unknown').narrow(value => !!value) })
      })
    }))
    expect(results.map(result => result.validate().isValid)).toEqual(Array.from({ length: 20 }).fill(false))
  })

  it('keeps metadata local while both submit APIs aggregate the scope', async () => {
    const name = ref('')
    const { bad, good, group } = await setup(() => {
      const schema = type({ name: 'string > 0' })
      const zodSchema = z.object({ name: z.string().min(1) })
      const register = (state: { name: string | typeof name }) => zod
        ? useValidation({ state, schema: zodSchema })
        : useValidation({ state, schema })

      return {
        group: useValidation(),
        bad: register({ name }),
        good: register({ name: 'Ada' }),
      }
    })
    const { validation } = good
    expect(validation.getMeta('name').isValidationVisible).toBeFalsy()
    const { isValid, errors } = group.validate()
    expect(isValid).toBe(false)
    expect(errors).toHaveLength(1)
    expect(errors[0]?.$componentName).toBe(bad.componentName)
    expect(validation.validate()).toEqual({ isValid: false, errors: [errors[0]?.$message] })
    expect(validation.getMeta('name').errors).toEqual([])
    expect(validation.getMeta().errors).toEqual([])
    expect(validation.getMeta('name', { local: false }).errors).toEqual(errors)
    expect(bad.validation.getMeta('name').isValidationVisible).toBe(true)
    const index = good.errorsStructure.value
    expect(index.byScopeByPath.base?.name?.[0]).toBe(errors[0])
    expect(index.byScopeByComponentName.base?.[bad.componentName]?.[0]).toBe(errors[0])
    group.reset()
    expect(bad.validation.getMeta('name').isValidationVisible).toBe(false)
    name.value = 'Ada'
    expect(group.validate()).toEqual({ isValid: true, errors: [] })
  })

  it('resolves per-field getters reactively and preserves function data', async () => {
    const value = ref('Ada')
    const fn = vi.fn(() => 'domain callback')
    const state = { name: () => value.value, fn, count: () => 1 }
    const form = await setup(() => zod
      ? useValidation({ state, schema: z.object({ name: z.string().min(1), fn: z.function(), count: z.union([z.number(), z.string()]) }) })
      : useValidation({ state, schema: type({ name: 'string > 0', fn: 'Function', count: 'number | string' }) }))
    expect(form.validate().isValid).toBe(true)
    value.value = ''
    expect(form.validate().isValid).toBe(false)
    value.value = 'Ada'
    expect(form.validate().isValid).toBe(true)
    expect(fn).not.toHaveBeenCalled()
  })

  it('replaces reactive schemas and cleans up when a nested effect stops', async () => {
    const active = ref(false)
    const scope = effectScope()
    const { group, owner } = await setup(() => {
      const group = useValidation()
      const state = { name: '' }
      const owner = scope.run(() => zod
        ? useValidation({ state, schema: computed(() => active.value ? z.object({ name: z.string().min(1) }) : undefined) })
        : useValidation({ state, schema: computed(() => active.value ? type({ name: 'string > 0' }) : undefined) }))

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
          useValidation({ state, schema: z.object({ name: z.string().min(1) }) })
        } else {
          useValidation({ state, schema: type({ name: 'string > 0' }) })
        }

        return () => h(TextInput, { validationPath: 'name', name: props.id })
      },
    })
    let group!: ReturnType<typeof useValidation>
    const host = await mountSuspended(defineComponent({
      setup() {
        group = useValidation()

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

  it('keeps new owners hidden until the next submit, even with a visible sibling', async () => {
    const show = ref(false)
    const City = defineComponent({
      setup() {
        const state = { city: '' }
        if (zod) {
          useValidation({ state, schema: z.object({ city: z.string().min(1) }) })
        } else {
          useValidation({ state, schema: type({ city: 'string > 0' }) })
        }

        return () => h(TextInput, { validationPath: 'city' })
      },
    })
    let group!: ReturnType<typeof useValidation>
    const host = await mountSuspended(defineComponent({
      setup() {
        const state = { name: '' }
        if (zod) {
          useValidation({ state, schema: z.object({ name: z.string().min(1) }), immediate: true })
        } else {
          useValidation({ state, schema: type({ name: 'string > 0' }), immediate: true })
        }
        group = useValidation()

        return () => h('div', [h(TextInput, { validationPath: 'name' }), show.value && h(City)])
      },
    }))
    onTestFinished(() => host.unmount())
    for (let i = 0; i < 2; i++) {
      show.value = true
      await nextTick()
      expect(host.findAll('[role="alert"]')).toHaveLength(1)
      expect(group.validate().errors.map(error => error.$path)).toEqual(['name', 'city'])
      await nextTick()
      expect(host.findAll('[role="alert"]')).toHaveLength(2)
      show.value = false
      await nextTick()
      expect(group.validation.getMeta(undefined, { local: false }).messages).toHaveLength(1)
      expect(host.findAll('[role="alert"]')).toHaveLength(1)
    }
  })

  it('only parses changed registrations when reading field metadata or submitting', async () => {
    const calls = vi.fn(() => true)
    const values = Array.from({ length: 25 }, () => ref('Ada'))
    const owners = await setup(() => values.map((name, i) => {
      const scope = String(i)
      const state = { name }

      return zod
        ? useValidation({ scope, state, schema: z.object({ name: z.string() }).refine(calls) })
        : useValidation({ scope, state, schema: type({ name: 'string' }).narrow(calls) })
    }))
    owners[0]!.validation.getMeta('name')
    expect(calls).toHaveBeenCalledTimes(1)
    values[0]!.value = 'Lin'
    owners[0]!.validate()
    owners[0]!.validation.getMeta('name')
    expect(calls).toHaveBeenCalledTimes(2)
    expect(Object.keys(owners[0]!.errorsStructure.value.byScope)).toHaveLength(25)
    expect(calls).toHaveBeenCalledTimes(26)
    values[1]!.value = 'Pat'
    owners[0]!.validate()
    expect(calls).toHaveBeenCalledTimes(26)
  })
})

it('matches cumulative ancestors and complete child segments in both metadata readers', async () => {
  const { owner, reader } = await setup(() => {
    const state = { a: { b: { c: '' } }, b: '', id: '', identity: '', items: Array.from<string>({ length: 11 }).fill('') }
    const schema = z.object({
      a: z.object({ b: z.object({ c: z.string() }) }),
      b: z.string(),
      id: z.string(),
      identity: z.string(),
      items: z.array(z.string()),
    }).superRefine((_, ctx) => {
      for (const message of ['a', 'a.b', 'b', 'a.b.c', 'id', 'identity', 'items.1', 'items.10']) {
        ctx.addIssue({ code: 'custom', path: message.split('.'), message })
      }
    })
    const owner = useValidation({ schema, state })

    return { owner, reader: useValidation() }
  })
  for (const { validation } of [owner, reader]) {
    expect(validation.getMeta('a.b.c').messages).toEqual(['a', 'a.b', 'a.b.c'])
    expect(validation.getMeta('id', { includeChildren: true }).messages).toEqual(['id'])
    expect(validation.getMeta('items.1', { includeChildren: true }).messages).toEqual(['items.1'])
    expect(validation.getMeta('items', { includeChildren: true }).messages).toEqual(['items.1', 'items.10'])
  }
})

it('does not invoke callbacks rejected by a user-defined ArkType predicate', async () => {
  const callback = vi.fn(() => 'unexpected')
  const schema = type({ fn: type('unknown').narrow(value => typeof value === 'string') })
  const owner = await setup(() => useValidation({ state: { fn: callback }, schema }))
  expect(owner.validate().isValid).toBe(false)
  expect(callback).not.toHaveBeenCalled()
})

it('does not interpret valid ArkType data as a Zod failure', async () => {
  const state = { success: false, error: { issues: ['not a validation result'] } }
  const owner = await setup(() => useValidation({ state, schema: type({ success: 'boolean', error: { issues: 'string[]' } }) }))
  expect(owner.validate().isValid).toBe(true)
})

it('handles inherited property names in scopes and error paths', async () => {
  const schema = z.object({ constructor: z.string().min(1), toString: z.string().min(1), prototype: z.string().min(1) })
  const state = { constructor: '', toString: '', prototype: '' }
  const owner = await setup(() => useValidation({ state, schema, scope: 'constructor' }))
  expect(owner.validate().errors).toHaveLength(3)
  for (const path of ['constructor', 'toString', 'prototype'] as const) {
    expect(owner.validation.getMeta(path).errors).toHaveLength(1)
  }
})

it('infers Zod input presence without executing default factories or refinements', async () => {
  const factory = vi.fn(() => 'default')
  const schema = z.object({ name: z.coerce.string(), nick: z.string().default(factory) }).transform(data => data)
  const owner = await setup(() => useValidation({ state: { name: 'Ada', nick: 'A' }, schema }))
  expect(owner.validation.getMeta('name').isRequired).toBe(true)
  expect(owner.validation.getMeta('nick').isRequired).toBe(false)
  expect(factory).not.toHaveBeenCalled()
})

it('allows independent lists to add using their current schema', async () => {
  const add = vi.fn()
  const schema = shallowRef(type('string > 5'))
  const host = await mountSuspended(defineComponent({
    setup() {
      useValidation()

      return () => h('div', ['Ada', 'x'].map(search => h(List, {
        'items': [],
        search,
        'addConfig': { enabled: true, validationSchema: schema.value },
        'selectionConfig': { enabled: true },
        'onAdd:item': add,
      })))
    },
  }))
  onTestFinished(() => host.unmount())
  expect(host.find('[role="option"]').exists()).toBe(false)
  schema.value = type('string > 1')
  await vi.waitFor(() => expect(host.findAll('[role="option"]')).toHaveLength(1))
  await host.get('[role="option"]').trigger('click')
  await vi.waitFor(() => expect(add).toHaveBeenCalledOnce())
})

it('resolves coercion and union getters, preserves literal function keys and infers preprocess markers', async () => {
  const name = ref('')
  const callback = vi.fn()
  const schema = z.object({
    'name': z.coerce.string().min(1),
    'note': z.union([z.string(), z.null()]),
    'a.b': z.function(),
    'a': z.object({ b: z.string() }),
    'code': z.preprocess(value => value, z.string()),
  })
  const state = { 'name': () => name.value, 'note': () => null, 'a.b': callback, 'a': { b: 'ok' }, 'code': 'AA' }
  const owner = await setup(() => useValidation({ state, schema }))
  expect(owner.validate().errors.map(issue => issue.$path)).toEqual(['name'])
  expect(owner.validation.getMeta('code').isRequired).toBe(true)
  name.value = 'Ada'
  expect(owner.validate().isValid).toBe(true)
  expect(callback).not.toHaveBeenCalled()
})

it('updates the visible List candidate and inline message when a stable rule changes', async () => {
  const blocked = ref('Lin')
  const schema = type('string').narrow(value => value !== blocked.value)
  const host = await mountSuspended(List, {
    props: {
      items: [],
      search: 'Ada',
      searchConfig: { enabled: true },
      selectionConfig: { enabled: true },
      addConfig: { enabled: true, validationSchema: schema },
    },
  })
  onTestFinished(() => host.unmount())
  await vi.waitFor(() => expect(host.find('[role="option"]').exists()).toBe(true))
  blocked.value = 'Ada'
  await nextTick()
  expect(host.find('[role="option"]').exists()).toBe(false)
  expect(host.get('input').attributes('aria-invalid')).toBe('true')
  expect(host.find('[role="alert"]').exists()).toBe(true)
  blocked.value = 'Lin'
  await nextTick()
  expect(host.find('[role="option"]').exists()).toBe(true)
  expect(host.find('[role="alert"]').exists()).toBe(false)
})

it('drops stopped registrations even when the owner component stays mounted', async () => {
  const { reader, disposed } = await setup(() => {
    const schema = z.object({ name: z.string().min(1) })
    const reader = useValidation()
    function addTemporaryOwner() {
      const scope = effectScope()
      const owner = scope.run(() => useValidation({ schema, state: { name: '' } }))
      scope.stop()

      return owner
    }
    for (let i = 0; i < 100; i++) {
      addTemporaryOwner()
    }

    return { reader, disposed: addTemporaryOwner() }
  })
  expect(reader.validate().isValid).toBe(true)
  expect(disposed?.validation.getMeta('name').errors).toEqual([])
})

it('validates missing serialized values and allows comparators that take no value', async () => {
  const row = reactive<IQueryBuilderItem>({
    id: 'item',
    path: '0.children.0',
    field: 'customer',
    dataType: 'string',
    comparator: ComparatorEnum.CONTAINS,
  })
  let group!: ReturnType<typeof useValidation>
  const host = await mountSuspended(defineComponent({
    setup() {
      group = useValidation({ scope: '_qb' })
      const columns = [new TableColumn({ field: 'customer', label: 'Customer', dataType: 'string' })]

      return () => h(QueryBuilder, {
        columns,
        editable: true,
        items: [{ id: 'root', isGroup: true, condition: 'AND', path: '0', children: [row] }],
      })
    },
  }))
  onTestFinished(() => host.unmount())
  expect(group.validate().errors.map(error => error.$path)).toEqual(['value'])
  await host.get('[data-slot="actions"] [aria-expanded]').trigger('click')
  expect(group.validate().isValid).toBe(false)
  row.comparator = ComparatorEnum.IS_EMPTY
  await nextTick()
  expect(group.validate().isValid).toBe(true)
})

it('preserves compatible text across field switches and clears it for list and no-value comparators', async () => {
  const row = reactive<IQueryBuilderItem>({
    id: 'item',
    path: '0.children.0',
    field: 'name',
    dataType: 'string',
    comparator: ComparatorEnum.CONTAINS,
    value: 'Ada',
  })
  let group!: ReturnType<typeof useValidation>
  const host = await mountSuspended(defineComponent({
    setup() {
      group = useValidation({ scope: '_qb' })
      const columns = [
        new TableColumn({ field: 'name', dataType: 'string', comparator: ComparatorEnum.CONTAINS }),
        new TableColumn({ field: 'city', dataType: 'string', comparator: ComparatorEnum.EQUAL }),
        new TableColumn({ field: 'tags', dataType: 'string', comparator: ComparatorEnum.IN }),
        new TableColumn({ field: 'country', dataType: 'string', comparator: ComparatorEnum.IS_EMPTY }),
        new TableColumn({
          field: 'custom',
          dataType: 'string',
          comparator: ComparatorEnum.EQUAL,
          filterComponent: { component: 'input', comparators: [] },
        }),
      ]

      return () => h(QueryBuilder, {
        columns,
        editable: true,
        items: [{ id: 'root', isGroup: true, condition: 'AND', path: '0', children: [row] }],
      })
    },
  }))
  onTestFinished(() => host.unmount())
  async function changeField(field: string) {
    host.getComponent(Selector).vm.$emit('update:modelValue', field)
    await nextTick()
    expect(row.field).toBe(field)
  }

  await changeField('city')
  expect(row.value).toBe('Ada')
  await changeField('tags')
  expect(row.value).toBeUndefined()
  expect(group.validate().isValid).toBe(false)
  row.value = ['Ada']
  await changeField('name')
  expect(row.value).toBeUndefined()
  row.value = ''
  expect(group.validate().isValid).toBe(false)
  row.value = 'Ada'
  await changeField('country')
  expect(row.value).toBeUndefined()
  expect(group.validate().isValid).toBe(true)
  await changeField('name')
  row.value = 'Ada'
  await changeField('custom')
  expect(row.value).toBeUndefined()
})

it('binds distinct paths in a shared setup to the schema declaring each field', async () => {
  const host = await mountSuspended(defineComponent({
    setup() {
      useValidation({ schema: z.object({ name: z.string().min(1) }), state: { name: '' }, immediate: true })
      useValidation({ schema: type({ 'city?': 'string' }), state: { city: 'Prague' } })

      return () => h('div', [
        h(TextInput, { validationPath: 'name', name: 'name' }),
        h(TextInput, { validationPath: 'city', name: 'city' }),
      ])
    },
  }))
  onTestFinished(() => host.unmount())
  expect(host.get('[name="name"]').attributes('aria-invalid')).toBe('true')
  expect(host.get('[name="city"]').attributes('aria-invalid')).not.toBe('true')
})

it('preserves shorthand across unions, records, preprocessors and instance checks', async () => {
  const schema = z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('booking'),
      date: z.instanceof(Date),
      key: z.preprocess(value => value, z.string()),
      note: z.lazy(() => z.string().nullable()),
    }),
    z.object({ kind: z.literal('other') }),
  ])
  const state = {
    kind: 'booking' as const,
    date: () => new Date(),
    key: computed(() => 'key'),
    note: () => null,
  }
  const forms = await setup(() => [
    useValidation({ state, schema, scope: 'booking' }),
    useValidation({ state: { key: () => 'ok' }, schema: z.record(z.string(), z.string()), scope: 'record' }),
    useValidation({ state: { key: () => 'ok' }, schema: type('Record<string, string>'), scope: 'arkRecord' }),
  ])
  expect(forms.map(form => form.validate().isValid)).toEqual([true, true, true])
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
      ? useValidation({ state, schema: z.string().transform(transform) })
      : useValidation({ state, schema: type('string').pipe(transform) }))
    expect(form.validate().isValid).toBe(true)
    state.value = 'bad'
    expect(() => form.validate()).toThrow('Rejected input')
    expect(() => form.validation.validate()).toThrow('Rejected input')
    expect(() => form.validation.getMeta()).toThrow('Rejected input')
    state.value = 'valid'
    expect(form.validate().isValid).toBe(true)
  })

  it('validates refs and getter shorthand in a frozen record', async () => {
    const name = ref('Ada')
    const state = Object.freeze({ name, copy: () => name.value })
    const form = await setup(() => zod
      ? useValidation({ state, schema: z.object({ name: z.string().min(1), copy: z.string().min(1) }) })
      : useValidation({ state, schema: type({ name: 'string > 0', copy: 'string > 0' }) }))
    expect(form.validate().isValid).toBe(true)
    name.value = ''
    expect(form.validate().errors).toHaveLength(2)
  })

  it('does not execute a tagged callback inside an intersection', async () => {
    const fn = Object.assign(vi.fn(() => 42), { kind: 'click' })
    const state = { fn }
    const form = await setup(() => zod
      ? useValidation({ state, schema: z.object({ fn: z.instanceof(Function).and(z.custom<Function>()) }) })
      : useValidation({ state, schema: type({ fn: type('Function').and({ kind: 'string' }) }) }))
    expect(form.validate().isValid).toBe(true)
    expect(fn).not.toHaveBeenCalled()
  })

  it('keeps suspended owners isolated from invalid siblings', async () => {
    const active = ref(true)
    const Sibling = defineComponent({
      props: { first: Boolean },
      setup(props) {
        const state = { name: props.first ? '' : 'Ada' }
        if (zod) {
          useValidation({ state, schema: computed(() => props.first || active.value ? z.object({ name: z.string().min(1) }) : undefined) })
        } else {
          useValidation({ state, schema: computed(() => props.first || active.value ? type({ name: 'string > 0' }) : undefined) })
        }

        return () => h(TextInput, { validationPath: 'name', label: 'Name' })
      },
    })
    let group!: ReturnType<typeof useValidation>
    const host = await mountSuspended(defineComponent({
      setup() {
        group = useValidation()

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

it('passes resolved field values into ArkType morphs without mutating state', async () => {
  const cost = ref('42')
  const state = {
    cost,
    label: () => ' name ',
    nested: { amount: cost },
    get unrelated(): never {
      throw new Error('Unrelated getter evaluated')
    },
  }
  const positive = type('string.numeric.parse').narrow(value => value > 0)
  const schema = type({ cost: positive, label: 'string.trim', nested: { amount: positive } })
  const form = await setup(() => useValidation({ state, schema }))
  expect(form.validate().isValid).toBe(true)
  expect(cost.value).toBe('42')
  cost.value = '-2'
  expect(form.validate().errors.map(issue => issue.$path).sort()).toEqual(['cost', 'nested.amount'])
})

it('uses intersection and record key semantics for required markers', async () => {
  const schema = z.object({ name: z.string().optional() }).and(z.object({
    name: z.string(),
    labels: z.record(z.string(), z.string()),
    fixed: z.record(z.enum(['key']), z.string()),
    partial: z.partialRecord(z.enum(['key']), z.string()),
  }))
  const form = await setup(() => useValidation({ schema }))
  expect(form.validation.getMeta('name').isRequired).toBe(true)
  expect(form.validation.getMeta('labels.key').isRequired).toBe(false)
  expect(form.validation.getMeta('fixed.key').isRequired).toBe(true)
  expect(form.validation.getMeta('partial.key').isRequired).toBe(false)
})

it('keeps callbacks intact for arbitrary Zod preprocessors', async () => {
  const fn = vi.fn(() => 'unexpected')
  const schema = z.object({ fn: z.preprocess(value => typeof value === 'function', z.literal(true)) })
  const form = await setup(() => useValidation({ state: { fn }, schema }))
  expect(form.validate().isValid).toBe(true)
  expect(fn).not.toHaveBeenCalled()
})

it.each([FileInput, FileInputSimple])('shows and clears file member errors on %s', async component => {
  const files = ref([{ name: '' }])
  const host = await mountSuspended(defineComponent({
    setup() {
      useValidation({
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

it('shows invalid array members on a ChipInput bound to the array', async () => {
  const tags = ref(['invalid'])
  const host = await mountSuspended(defineComponent({
    setup() {
      useValidation({ state: { tags }, schema: z.object({ tags: z.array(z.email()) }), immediate: true })

      return () => h(ChipInput, { validationPath: 'tags', modelValue: tags.value })
    },
  }))
  onTestFinished(() => host.unmount())
  expect(host.find('[role="alert"]').exists()).toBe(true)
  tags.value = ['valid@example.com']
  await nextTick()
  expect(host.find('[role="alert"]').exists()).toBe(false)
})

it('isolates query editors under a common validation provider and keeps no-value column filters valid', async () => {
  const row = reactive<IQueryBuilderItem>({
    id: 'item',
    path: '0.children.0',
    field: 'customer',
    dataType: 'string',
    comparator: ComparatorEnum.IN,
    value: [],
  })
  const editors: ReturnType<typeof provideQueryValidation>[] = []
  const Editor = defineComponent({
    props: { first: Boolean },
    setup(props) {
      editors.push(provideQueryValidation())
      const column = new TableColumn({ field: 'customer', label: 'Customer', dataType: 'string' })
      column.filters = [new FilterItem({ field: 'customer', comparator: ComparatorEnum.IS_EMPTY })]

      return () => h(QueryBuilder, {
        columns: [column],
        editable: true,
        showColumnFilters: true,
        items: [{ id: 'root', isGroup: true, condition: 'AND', path: '0', children: props.first ? [row] : [] }],
      })
    },
  })
  const host = await mountSuspended(defineComponent({
    setup() {
      useValidation()

      return () => h('div', [h(Editor, { first: true }), h(Editor)])
    },
  }))
  onTestFinished(() => host.unmount())
  expect(host.findAll('[data-slot="column-filters-title"]')).toHaveLength(2)
  expect(editors[1]!.validate().isValid).toBe(true)
  for (const comparator of [ComparatorEnum.IN, ComparatorEnum.NOT_IN]) {
    row.comparator = comparator
    row.value = []
    expect(editors[0]!.validate().isValid).toBe(false)
    expect(tableSerializeFilters([row])).toBe('')
    row.value = ['Ada']
    expect(editors[0]!.validate().isValid).toBe(true)
    expect(tableSerializeFilters([row])).toContain('Ada')
  }
})

it('stopped readers cannot acquire errors from the remaining registration', async () => {
  const { disposed, active } = await setup(() => {
    const schema = z.object({ name: z.string().min(1) })
    const scope = effectScope()
    const disposed = scope.run(() => useValidation({ schema, state: { name: 'ok' } }))
    const active = useValidation({ schema, state: { name: '' } })
    scope.stop()

    return { disposed, active }
  })
  expect(active.validate().isValid).toBe(false)
  expect(disposed?.validation.getMeta('name').errors).toEqual([])
})

it('restricted record keys do not shadow errors from an ancestor', async () => {
  const Child = defineComponent({
    setup() {
      useValidation({ schema: z.record(z.enum(['city']), z.string()), state: { city: 'Prague' } })

      return () => h(TextInput, { validationPath: 'name' })
    },
  })
  const host = await mountSuspended(defineComponent({
    setup() {
      useValidation({ schema: z.object({ name: z.string().min(1) }), state: { name: '' }, immediate: true })

      return () => h(Child)
    },
  }))
  onTestFinished(() => host.unmount())
  expect(host.find('[role="alert"]').exists()).toBe(true)
})

it('separates two mounted Table layout dialogs under one form provider', async () => {
  let parent!: ReturnType<typeof useValidation>
  const host = await mountSuspended(defineComponent({
    setup() {
      parent = useValidation()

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

it('treats omitted schema as a scope controller and explicit undefined schema as an inactive owner', async () => {
  const scope = 'controller-vs-inactive'
  let controller!: ReturnType<typeof useValidation>
  let inactive!: ReturnType<typeof useValidation>

  const ChildOwner = defineComponent({
    setup() {
      useValidation({ scope, state: { name: '' }, schema: z.object({ name: z.string().min(1) }) })

      return () => h('div')
    },
  })
  const InactiveSibling = defineComponent({
    setup() {
      inactive = useValidation({ scope, schema: undefined })

      return () => h('div')
    },
  })
  const host = await mountSuspended(defineComponent({
    setup() {
      controller = useValidation({ scope })

      return () => h('div', [h(ChildOwner), h(InactiveSibling)])
    },
  }))
  onTestFinished(() => host.unmount())

  expect(controller.validate().isValid).toBe(false)
  expect(controller.validation.getMeta('name').errors).toHaveLength(1)
  expect(controller.validation.getMeta('name').isRequired).toBe(true)
  expect(controller.validation.getMeta('name').isValidationVisible).toBe(true)

  expect(inactive.validation.getMeta('name')).toEqual({
    path: 'name',
    isRequired: false,
    isValidationVisible: false,
    errors: [],
    message: '',
    messages: [],
  })
})

it('throws a clear error when given an unsupported schema', async () => {
  const zod3Like = { safeParse: () => ({ success: true }) } as any
  const plainFn = (() => []) as any
  const first = await setup(() => useValidation({ state: { name: '' }, schema: zod3Like }))
  const second = await setup(() => useValidation({ state: { name: '' }, schema: plainFn }))

  expect(() => first.validate()).toThrow(new TypeError('useValidation supports Zod 4 and ArkType schemas.'))
  expect(() => second.validate()).toThrow(new TypeError('useValidation supports Zod 4 and ArkType schemas.'))
})
