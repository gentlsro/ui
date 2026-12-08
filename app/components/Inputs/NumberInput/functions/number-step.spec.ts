import { describe, expect, it } from 'vitest'
import { countDecimals, getSteppedValue } from './number-step'

describe('number step', () => {
  it.each([
    { value: 1, decimals: 0 },
    { value: 0.25, decimals: 2 },
    { value: 1e-7, decimals: 7 },
    { value: 1.5e-7, decimals: 8 },
    { value: 1e21, decimals: 0 },
    { value: undefined, decimals: 0 },
    { value: Number.NaN, decimals: 0 },
  ])('counts $decimals decimals in $value', ({ value, decimals }) => {
    expect(countDecimals(value)).toBe(decimals)
  })

  it.each([
    // A fractional value keeps its fraction instead of snapping to the step
    { value: 1.25, step: -1, expected: 0.25 },
    { value: 99.99, step: -1, expected: 98.99 },
    // A fractional bound reached by the clamp keeps its fraction on the way back
    { value: 1, step: 1, max: 1.25, expected: 1.25 },
    { value: 1.25, step: -1, max: 1.25, expected: 0.25 },
    { value: 1, step: -1, min: 0.5, expected: 0.5 },
    { value: 0.5, step: 1, min: 0.5, expected: 1.5 },
    // A step written in exponent form moves the value
    { value: 0, step: 1e-7, expected: 1e-7 },
    // Floating point noise is removed
    { value: 0.1, step: 0.2, expected: 0.3 },
    { value: 0.3, step: -0.1, expected: 0.2 },
    // The bounds stop the step
    { value: 0, step: -0.5, min: 0, expected: 0 },
    { value: 10, step: 1, max: 10, expected: 10 },
  ])('steps $value by $step to $expected', ({ value, step, min, max, expected }) => {
    expect(getSteppedValue({ value, step, min, max })).toBe(expected)
  })
})
