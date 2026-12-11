// Types
import type { IDialogProps } from '../types/dialog-props.type'

// Functions
import { useDialogUtils } from './useDialogUtils'

export function useDialogLayout(
  model: Ref<boolean>,
  props: IDialogProps,
  getHost?: () => HTMLElement | null | undefined,
) {
  // Utils
  const { getElement } = useDialogUtils()
  // Older VDOM callers derive the trigger from the mounted dialog's parent.
  /* eslint-disable vapor/renderer-independent -- fallback for older VDOM callers that pass no getHost; Vapor callers pass it */
  const legacyOwner = getHost ? null : getCurrentInstance()
  const resolveHost = getHost ?? (() => legacyOwner?.proxy?.$el?.parentElement)
  /* eslint-enable vapor/renderer-independent */

  // Layout
  const floatingEl = ref<HTMLDivElement>()
  const triggerEl = ref<ReturnType<typeof getElement>>()
  const contentEl = ref<HTMLElement>()
  const dialogWrapperEl = ref<HTMLElement>()

  function toggle(ev?: Event) {
    if (ev?.type === 'contextmenu') {
      ev.preventDefault()
    }

    model.value = !model.value
  }

  const isMounted = ref(false)
  onMounted(() => isMounted.value = true)

  // Capture the exact target/event for cleanup. Both can change while mounted;
  // reading the new props during cleanup would leave the old listener attached.
  watchEffect(onCleanup => {
    if (!isMounted.value) {
      return
    }

    const parentEl = resolveHost() ?? undefined
    const target = getElement({ elRef: props.target ?? parentEl, parentEl })
    const event = props.trigger ?? 'click'
    triggerEl.value = target

    if (!props.manual && target instanceof HTMLElement) {
      target.addEventListener(event, toggle)
      onCleanup(() => target.removeEventListener(event, toggle))
    }
  }, { flush: 'post' })

  return {
    triggerEl,
    contentEl,
    dialogWrapperEl,
    floatingEl,
  }
}
