// @vapor-ready
import type { InjectionKey } from 'vue'

/**
 * Whether the page is first shown on a phone, as the server reads it from the request. Provide the same value on the
 * server and on the client (`app.provide(INITIAL_MOBILE_KEY, isMobile)`), so both render the same markup
 */
export const INITIAL_MOBILE_KEY: InjectionKey<MaybeRefOrGetter<boolean>> = Symbol('initialMobile')

/**
 * The first render's guess of a phone, for a layout that depends on a width only the mounted element knows. `false`
 * unless the app provides `INITIAL_MOBILE_KEY`
 */
export function useInitialMobile() {
  const isMobile = inject(INITIAL_MOBILE_KEY, false)

  return computed(() => toValue(isMobile))
}
