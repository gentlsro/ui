import type { Ref } from 'vue'
import { stepFromKey } from '@ui-sdk/core/number'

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

type INumberStepModelOptions = {
  /** The step: a number, `auto` (grows with the value) or nothing (no stepping) */
  step: () => number | 'auto' | null | undefined
  min?: () => number | undefined
  max?: () => number | undefined
  /** The value written when the input is empty: stepping from it starts at 0 */
  emptyValue?: () => unknown
}

/**
 * Stepping a number model: the step buttons and the spinbutton's keys (NumberInput, CurrencyInput) share it.
 * `auto` steps by 1 up to 200, by 100 up to 20 000 and by 1 000 above
 */
export function useNumberStep(model: Ref<unknown>, options: INumberStepModelOptions) {
  const stepSize = computed(() => {
    const step = options.step()

    if (!model.value) {
      return typeof step === 'number' ? step : 1
    }

    if (step !== 'auto') {
      return step || 0
    }

    if (+model.value <= 200) {
      return 1
    } else if (+model.value <= 20000) {
      return 100
    } else {
      return 1000
    }
  })

  /** Steps the model: `direction` 1 up, -1 down; `multiplier` 10 for the large step (Page Up / Down, Shift) */
  function stepBy(direction: 1 | -1, multiplier = 1) {
    let currentValue = model.value

    if (
      isNil(currentValue)
      || Number.isNaN(+currentValue!)
      || currentValue === ''
      || currentValue === options.emptyValue?.()
    ) {
      currentValue = 0
    }

    model.value = getSteppedValue({
      value: +currentValue!,
      step: stepSize.value * direction * multiplier,
      min: options.min?.(),
      max: options.max?.(),
    })
  }

  /**
   * The spinbutton's keys: Up and Down step, Shift and Page Up / Down take ten steps. Left, Right, Home and End stay
   * the caret's. Returns whether the key stepped (it then prevents the default)
   */
  function handleStepKey(ev: KeyboardEvent) {
    const move = stepFromKey(ev, { arrows: 'vertical' })

    if (!move?.direction || !stepSize.value || ev.ctrlKey || ev.metaKey) {
      return false
    }

    ev.preventDefault()
    stepBy(move.direction, move.size === 'large' ? 10 : 1)

    return true
  }

  return { stepSize, stepBy, handleStepKey }
}
