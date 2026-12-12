import { type } from 'arktype'
import { computed, ref, shallowRef } from 'vue'
import { z } from 'zod'
import { useZod } from '../../app/composables/useZod'
import { useArk } from '../../app/composables/useArk'
import type { ExtendedError } from '../../app/stores/validation.store'

// Compile-only consumer examples. Form state and issue paths describe inputs.
export function validationTypes() {
  const zod = z.object({
    cost: z.string().transform(Number),
    count: z.number().default(1),
    lines: z.array(z.object({ sku: z.string() })),
  }).transform(({ cost }) => ({ amount: cost }))
  const ark = type({ cost: 'string.numeric.parse', lines: type({ sku: 'string' }).array() })
  const cost = ref('12')
  const state = { cost, lines: [{ sku: 'A' }] }
  const first = useZod({ schema: shallowRef(zod), state })
  const second = useArk({ schema: computed(() => ark), state })
  for (const form of [first, second]) {
    const errors: ExtendedError[] = form.validate().errors
    const messages: string[] = form.validation.validate().errors
    const validation: IValidation = form.validation
    form.validation.getMeta('cost')
    form.validation.getMeta('lines', { includeChildren: true })
    form.validation.getMeta('lines.0.sku')
    // @ts-expect-error Output-only keys aren't present on the form.
    form.validation.getMeta('amount')
    // @ts-expect-error Invalid nested field.
    form.validation.getMeta('lines.0.id')
    if (errors.length || messages.length) {
      validation.reset()
    }
  }

  useZod({ schema: zod, state: { cost: () => cost.value, lines: [] } })
  useArk({ schema: ark, state: () => ({ cost: cost.value, lines: [] }) })
  // @ts-expect-error A number is the transform output, not the input.
  useZod({ schema: zod, state: { cost: 12, lines: [] } })
  // @ts-expect-error The ArkType morph also expects a string.
  useArk({ schema: ark, state: { cost: 12, lines: [] } })

  useZod({ schema: z.string(), state: '' }).validation.getMeta('')
  useArk({ schema: type('string'), state: '' }).validation.getMeta('')
  const address = { city: ref('Prague') }
  useZod({ schema: z.object({ address: z.object({ city: z.string() }) }), state: { address } })
  useArk({ schema: type({ address: { city: 'string' } }), state: { address } })

  const order = useZod({
    schema: z.object({
      orders: z.array(z.object({ lines: z.array(z.object({ sku: z.string() })) })),
      attachment: z.file(),
    }),
  })
  order.validation.getMeta('orders.0.lines.0.sku')
  // @ts-expect-error File methods are not form fields.
  order.validation.getMeta('attachment.arrayBuffer')
}
