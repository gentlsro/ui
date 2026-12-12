import { CURRENCY_DEFAULT } from '#layers/utilities/app/i18n'

export function currencySymbol(
  props: { noCurrency?: boolean, currency?: string },
  locale?: { code: string, currency?: unknown },
) {
  if (props.noCurrency) {
    return undefined
  }

  if (props.currency || typeof locale?.currency !== 'string') {
    return props.currency ?? CURRENCY_DEFAULT
  }

  return new Intl.NumberFormat(locale.code, { style: 'currency', currency: locale.currency })
    .formatToParts(1)
    .find(part => part.type === 'currency')
    ?.value ?? CURRENCY_DEFAULT
}
