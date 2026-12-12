import { describe, expect, it } from 'vitest'
import { getSteppedValue } from './number-step'

describe('number step', () => {
  it.each([
    // A fractional value keeps its fraction instead of snapping to the step
    { value: 1.25, step: -1, expected: 0.25 },
    // A fractional bound reached by the clamp keeps its fraction on the way back
    { value: 1, step: 1, max: 1.25, expected: 1.25 },
    { value: 1.25, step: -1, max: 1.25, expected: 0.25 },
    { value: 1, step: -1, min: 0.5, expected: 0.5 },
    { value: 0.5, step: 1, min: 0.5, expected: 1.5 },
    // A step written in exponent form moves the value
    { value: 0, step: 1e-7, expected: 1e-7 },
    // Floating point noise is removed
    { value: 0.1, step: 0.2, expected: 0.3 },
    // The bounds stop the step
    { value: 0, step: -0.5, min: 0, expected: 0 },
  ])('steps $value by $step to $expected', ({ value, step, min, max, expected }) => {
    expect(getSteppedValue({ value, step, min, max })).toBe(expected)
  })
})
