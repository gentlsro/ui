type INumberStepOptions = {
  value: number
  /** The signed step: negative steps down */
  step: number
  min?: number
  max?: number
}

/** The decimal places a number needs, also when written in exponent form (`1e-7` needs 7) */
export function countDecimals(value?: number) {
  if (isNil(value) || !Number.isFinite(value)) {
    return 0
  }

  const [mantissa = '', exponent = '0'] = String(value).toLowerCase().split('e')
  const fractionLength = mantissa.split('.')[1]?.length ?? 0

  return Math.max(0, fractionLength - Number(exponent))
}

/**
 * Adds the step to the value and stops at the bounds. The sum is rounded to
 * the decimals of the step, the value and the bounds, which removes floating
 * point noise (0.1 + 0.2) without snapping 1.25 - 1 to 0
 */
export function getSteppedValue(options: INumberStepOptions) {
  const { value, step, min, max } = options
  const decimals = Math.max(
    countDecimals(step),
    countDecimals(value),
    countDecimals(min),
    countDecimals(max),
  )

  // `toFixed` takes at most 100 digits
  const rounded = Number((value + step).toFixed(Math.min(decimals, 100)))

  // Stop at the bounds: the mask would rewrite an out-of-range value
  // (min 0: -0.5 becomes 0.5), after the parent already received it
  return clamp(
    rounded,
    min ?? Number.NEGATIVE_INFINITY,
    max ?? Number.POSITIVE_INFINITY,
  )
}
