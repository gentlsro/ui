import type { IPivotGroupKeyOptions } from './pivot-group-key'
import { getDateTypes, getNumberDataTypes } from '#layers/utilities/app/utils/data-types'

/**
 * The date and number types group keys read, app-extended ones included.
 * Main thread only: it reads the Utilities config, which the worker bundle
 * must not load (an app config may call autoimports the worker lacks).
 */
export function resolvePivotGroupKeyTypes(): Required<Pick<IPivotGroupKeyOptions, 'dateTypes' | 'numberTypes'>> {
  return {
    dateTypes: getDateTypes(),
    numberTypes: getNumberDataTypes(),
  }
}
