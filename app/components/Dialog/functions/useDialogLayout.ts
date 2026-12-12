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
  const slots = useSlots()
  const trigger = usePopupTrigger('dialog')
  const slotEl = shallowRef<HTMLElement | null>(null)

  function syncTrigger() {
    slotEl.value = slots.trigger ? trigger.getEl() : null
  }

  onUpdated(syncTrigger)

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
  onMounted(() => {
    syncTrigger()
    isMounted.value = true
  })

  // Capture the exact target/event for cleanup. Both can change while mounted;
  // reading the new props during cleanup would leave the old listener attached.
  watchEffect(onCleanup => {
    if (!isMounted.value) {
      return
    }

    const target = isNil(props.target)
      ? slotEl.value
      : getElement({ elRef: props.target, parentEl: getHost?.() ?? undefined })
    const event = props.trigger ?? 'click'
    triggerEl.value = target

    if (target instanceof HTMLElement) {
      target.addEventListener(event, toggle)
      onCleanup(() => target.removeEventListener(event, toggle))
    }
  }, { flush: 'post' })

  return {
    triggerAttrs: trigger.attrs,
    triggerEl,
    contentEl,
    dialogWrapperEl,
    floatingEl,
  }
}
