// @vitest-environment happy-dom
import { createMask, DIRECTION } from 'imask'
import type { Masked } from 'imask'
import { describe, expect, it } from 'vitest'

// Functions
import {
  createDateTimeMask,
  parseMaskedDateTime,
} from './masked-datetime'

const CS = 'DD.MM.YYYY'
const US = 'MM/DD/YYYY'

/**
 * The component stores a `Datetime`, the mask only needs something that can be
 * split into the two display segments – a plain string keeps this spec free of
 * any Nuxt auto-imports.
 */
type TestValue = { date: string, time: string }

function createTestMaskOptions(datePattern: string, is12h: boolean) {
  return createDateTimeMask({
    datePattern,
    is12h,
    fromValue: value => (value as TestValue | undefined),
    toValue: ({ date, time }) => ({ date, time }) satisfies TestValue,
  })
}

/** Types `char` over the `[start, end)` range, the way a single keystroke does. */
function replaceInMask(mask: Masked, start: number, end: number, char: string) {
  mask.splice(start, end - start, char, DIRECTION.NONE, { input: true, raw: true })
}

/** Types into a mask the way IMask does for every single keystroke. */
function typeIntoMask(datePattern: string, is12h: boolean, input: string) {
  const options = createTestMaskOptions(datePattern, is12h)
  const mask = createMask(options)

  for (const char of input) {
    mask.append(char)
  }

  return { mask, options }
}

describe('parseMaskedDateTime', () => {
  it('converts a 12h value into a stored 24h time', () => {
    expect(parseMaskedDateTime('06/20/2026 01:45 PM', US, true)).toEqual({
      date: '06/20/2026',
      time: '13:45',
    })

    expect(parseMaskedDateTime('06/20/2026 12:05 AM', US, true)).toEqual({
      date: '06/20/2026',
      time: '00:05',
    })

    expect(parseMaskedDateTime('06/20/2026 12:05 PM', US, true)).toEqual({
      date: '06/20/2026',
      time: '12:05',
    })
  })
})

describe('date time mask input', () => {
  /**
   * `useInputUtils` writes the parsed value back into the mask on every accepted
   * input. IMask skips that write when `format` renders both values the same way,
   * which is what keeps a half typed value on screen instead of resetting it.
   */
  it.each([
    { input: '2', datePattern: CS, is12h: false, isDraft: true },
    { input: '200', datePattern: CS, is12h: false, isDraft: true },
    { input: '20062026', datePattern: CS, is12h: false, isDraft: true },
    { input: '2006202613', datePattern: CS, is12h: false, isDraft: true },
    { input: '200620261345', datePattern: CS, is12h: false, isDraft: false },
    { input: '062020260145', datePattern: US, is12h: true, isDraft: true },
    { input: '062020260145p', datePattern: US, is12h: true, isDraft: false },
  ])('keeps $input on screen when the parsed value is written back', ({ input, datePattern, is12h, isDraft }) => {
    const { mask, options } = typeIntoMask(datePattern, is12h, input)
    const typed = mask.typedValue

    // A half filled value stays the raw draft, a complete one becomes a value
    if (isDraft) {
      expect(typed).toBe(mask.value)
    } else {
      expect(typed).toEqual(expect.objectContaining({ time: expect.any(String) }))
    }

    expect((options.format as any)(typed, mask)).toBe(mask.value)
    expect(mask.typedValueEquals(typed)).toBe(true)
  })
})

describe('date time mask editing', () => {
  /** A 12h mask holding a complete value, eg. `06/20/2026 01:45 PM`. */
  function createFilledMask(time: string, date = '06/20/2026') {
    const mask = createMask(createTestMaskOptions(US, true))

    mask.typedValue = { date, time } satisfies TestValue

    return mask
  }

  it('switches the period when it is typed over', () => {
    const mask = createFilledMask('13:45')

    replaceInMask(mask, 17, 19, 'a')

    expect(mask.value).toBe('06/20/2026 01:45 AM')
    expect(mask.typedValue).toEqual({ date: '06/20/2026', time: '01:45' })
  })
})

describe('date time mask round trip', () => {
  it('reads its own text back as the value it rendered, and an edit as a new value', () => {
    // A stored value can hold more than its text shows (seconds, an ISO string)
    const value = { date: '20.06.2026', time: '13:45', seconds: 30 }
    const mask = createMask(createTestMaskOptions(CS, false))

    mask.typedValue = value

    expect(mask.value).toBe('20.06.2026 13:45')
    expect(mask.typedValue).toBe(value)

    replaceInMask(mask, 0, 2, '21')

    expect(mask.typedValue).toEqual({ date: '21.06.2026', time: '13:45' })
  })
})
