import utilsConfig from '$utilsConfig'
import type { ExtendedDataType } from '$dataType'

// Components
import Checkbox from '../../../Checkbox/Checkbox.vue'
import TextInput from '../../TextInput/TextInput.vue'
import DateInput from '../../DateInput/DateInput.vue'
import TimeInput from '../../TimeInput/TimeInput.vue'
import NumberInput from '../../NumberInput/NumberInput.vue'
import CurrencyInput from '../../CurrencyInput/CurrencyInput.vue'
import DurationInput from '../../DurationInput/DurationInput.vue'
import YearMonthSelector from '../../../YearMonthSelector/YearMonthSelector.vue'

// A boolean reads as the formatted text and the Table's check read it: a 1 or
// a 'true' from an API is checked. Array models and other check values (an
// `indeterminateValue` of null, a `checkValue` of 'Y') compare as Checkbox does.
function compareBooleanValue(value: unknown, against: unknown) {
  if (Array.isArray(value)) {
    return value.includes(against)
  }

  return typeof against === 'boolean' ? parseBool(value) === against : value === against
}

export function getInputByDataType(
  dataType: ExtendedDataType,
  options?: { props?: IItem, icon?: string },
) {
  const { props } = options ?? {}

  const _dataType = dataType as keyof typeof utilsConfig.dataTypeExtend.inputByDataType
  const customComponent = utilsConfig.dataTypeExtend.inputByDataType?.[_dataType]

  if (customComponent) {
    return createComponent(customComponent)
  }

  switch (dataType) {
    case 'string':
    case 'stringSimple':
      return createComponent({
        component: TextInput,
        props,
        icon: 'i-lucide:type',
      })

    case 'number':
    case 'numberSimple':
    case 'percent':
    case 'percentSimple':
      return createComponent({
        component: NumberInput,
        props,
        icon: 'i-lucide:hash',
      })

    case 'currency':
    case 'currencySimple':
      return createComponent({
        component: CurrencyInput,
        props,
        icon: 'i-lucide:currency',
      })

    case 'duration':
    case 'durationSimple':
      return createComponent({
        component: DurationInput,
        props,
        icon: 'i-lucide:timer',
      })

      break

    case 'boolean':
    case 'booleanSimple':
    case 'bool':
    case 'boolSimple':
      return createComponent({
        component: Checkbox,
        props: { comparatorFn: compareBooleanValue, ...props },
        icon: 'i-lucide:toggle-left',
      })

    case 'date':
    case 'dateSimple':
    case 'datetime':
    case 'datetimeSimple':
    case 'fullDateTime':
    case 'fullDateTimeSimple':
      return createComponent({
        component: DateInput,
        props,
        icon: 'i-lucide:calendar',
      })

    case 'timestamp':
    case 'timestampSimple':
      return createComponent({
        component: DateInput,
        props: { ...props, utc: true },
        icon: 'i-lucide:calendar',
      })

    case 'yearMonth':
    case 'yearMonthSimple':
      return createComponent({
        component: YearMonthSelector,
        props,
        icon: 'i-lucide:calendar-days',
      })

    case 'time':
    case 'timeSimple':
      return createComponent({
        component: TimeInput,
        props,
        icon: 'i-lucide:clock',
      })

    default:
      return createComponent({
        component: TextInput,
        props,
        icon: 'i-lucide:circle-question-mark',
      })
  }
}
