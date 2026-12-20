import { type } from 'arktype'
import type { MaybeRef } from 'vue'
import { computed, ref, shallowRef } from 'vue'
import { z } from 'zod'
import { useValidation } from '../../app/composables/useValidation'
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
  const first = useValidation({ schema: shallowRef(zod), state })
  const second = useValidation({ schema: computed(() => ark), state })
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

  useValidation({ schema: zod, state: { cost: () => cost.value, lines: [] } })
  useValidation({ schema: ark, state: () => ({ cost: cost.value, lines: [] }) })
  // @ts-expect-error A number is the transform output, not the input.
  useValidation({ schema: zod, state: { cost: 12, lines: [] } })
  // @ts-expect-error The ArkType morph also expects a string.
  useValidation({ schema: ark, state: { cost: 12, lines: [] } })

  useValidation({ schema: z.string(), state: '' }).validation.getMeta('')
  useValidation({ schema: type('string'), state: '' }).validation.getMeta('')
  const address = { city: ref('Prague') }
  useValidation({ schema: z.object({ address: z.object({ city: z.string() }) }), state: { address } })
  useValidation({ schema: type({ address: { city: 'string' } }), state: { address } })

  const order = useValidation({
    schema: z.object({
      orders: z.array(z.object({ lines: z.array(z.object({ sku: z.string() })) })),
      attachment: z.file(),
    }),
  })
  order.validation.getMeta('orders.0.lines.0.sku')
  // @ts-expect-error File methods are not form fields.
  order.validation.getMeta('attachment.arrayBuffer')

  // Schema-less scope controllers accept arbitrary paths.
  const controller = useValidation({ scope: 'orders' })
  controller.validation.getMeta('anything')
  useValidation().validation.getMeta('anything')

  // Optional and reactive schemas keep typed paths.
  const maybeZod: MaybeRef<typeof zod | undefined> = shallowRef(zod)
  const optionalZod = useValidation({ schema: maybeZod, state })
  optionalZod.validation.getMeta('lines.0.sku')
  // @ts-expect-error Optional schemas still reject unknown paths.
  optionalZod.validation.getMeta('lines.0.id')

  const active = ref(true)
  const optionalArk = useValidation({ schema: computed(() => active.value ? ark : undefined), state })
  optionalArk.validation.getMeta('cost')
  // @ts-expect-error Optional ArkType schemas still reject unknown paths.
  optionalArk.validation.getMeta('missing')

  // Mixed engines in a single computed schema infer a union of input paths.
  const mixed = useValidation({ schema: computed(() => active.value ? zod : ark), state })
  mixed.validation.getMeta('cost')
  mixed.validation.getMeta('lines.0.sku')
  // @ts-expect-error Mixed engines still reject unknown paths.
  mixed.validation.getMeta('lines.0.id')

  // Widened schemas fall back to string paths; bare getter schemas are rejected because ArkType schemas are callable.
  const wideZod: z.ZodType = zod
  useValidation({ schema: wideZod }).validation.getMeta('any.path')
  // @ts-expect-error Pass a computed or ref for reactive schemas, not a getter function.
  useValidation({ schema: () => zod })
}
