import type { ComparatorEnum } from '$comparatorEnum'
import type { ExtendedDataType } from '$dataType'

// Functions
import { getComparatorsByDataType } from '#layers/utilities/app/constants/comparators-by-datatype.const'

// Constants
import { getSelectorComparators } from '#layers/utilities/app/constants/comparators-by-category.const'

/**
 * Gets the available comparators for a given data type
 */
export function getAvailableComparators(
  dataType: ExtendedDataType,
  options: {
    includeSelectorComparators?: boolean
    allowedComparators?: ComparatorEnum[]
    extraComparators?: ComparatorEnum[]
  } = {},
): ComparatorEnum[] {
  const {
    includeSelectorComparators,
    allowedComparators,
    extraComparators = [],
  } = options

  const selectorComparators = getSelectorComparators()
  const comparatorsByDataType = getComparatorsByDataType(dataType)
  const comparators: ComparatorEnum[] = [
    ...comparatorsByDataType,
    ...selectorComparators,
    ...extraComparators,
  ]

  if (allowedComparators) {
    return [...new Set(
      comparators.filter(comparator => allowedComparators.includes(comparator)),
    )]
  } else if (!includeSelectorComparators) {
    return [...new Set([
      ...comparators.filter(comparator => {
        return !selectorComparators.includes(comparator)
      }),
      ...comparatorsByDataType,
      ...extraComparators,
    ])]
  }

  return [...new Set([...comparators, ...extraComparators])]
}
