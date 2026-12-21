<script setup lang="ts">
import { mergeProps } from 'vue'
import type { PopupPlacement } from '../../composables/usePopupPosition'

// Types
import type { IMenuProxyExpose, IMenuProxyProps } from './types/menu-proxy-props.type'

// Composables
import { useOverlayPresentation } from '../../composables/useOverlayPresentation'

// Components
import Menu from '../Menu/Menu.vue'
import Dialog from '../Dialog/Dialog.vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<IMenuProxyProps>(), {
  ...getComponentProps('menuProxy'),
})

const emits = defineEmits<{
  (e: 'update:placement', placement: PopupPlacement): void
  (e: 'hide'): void
  (e: 'show'): void
  (e: 'beforeHide'): void
  (e: 'beforeShow'): void
}>()

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('menuProxy', props)
})

// Layout
const model = defineModel<boolean>({ default: false })
const virtualDimensions = defineModel<IMenuProxyProps['virtualDimensions']>('virtualDimensions')
const menuProxyEl = ref<IMenuProxyExpose>()

// Trigger ~ rendered once, outside the Menu / Dialog switch: the server renders
// the Dialog branch, and the trigger must not move when the breakpoint changes.
// Menu and Dialog get it as their `target` and `referenceTarget`
const trigger = usePopupTrigger('menu')
const triggerEl = shallowRef<HTMLElement | null>()
const panelId = useId()

const triggerProps = computed(() => ({
  ...trigger.attrs,
  'aria-haspopup': 'dialog' as const,
  'aria-expanded': !!model.value,
  'aria-controls': model.value ? panelId : undefined,
}))

// (the trigger's `aria-controls` points at the panel)
// Only Menu needs a dialog role. The compact panel already lives inside a native dialog.
const panelAttrs = { id: panelId }

// (the same for the `role` of a menu whose trigger is outside, in its owner)
const attrs = useAttrs()
const dialogRole = computed(() => attrs.role === 'dialog' ? { role: undefined } : {})

const target = computed(() => props.target ?? triggerEl.value ?? undefined)
const referenceTarget = computed(() => props.referenceTarget ?? triggerEl.value ?? undefined)

// Forward only the props each branch accepts so Dialog-only or Menu-only props
// do not fall through onto the panel root as raw HTML attributes
const menuForwardedProps = reactivePick(props, [
  'beforeHideFnc',
  'cover',
  'dense',
  'fallbackPlacements',
  'fit',
  'ignoreClickOutside',
  'manual',
  'matchHeight',
  'matchWidth',
  'maxHeight',
  'noArrow',
  'noBounce',
  'noClose',
  'noMove',
  'noTransition',
  'noUplift',
  'offset',
  'persistent',
  'placement',
  'title',
  'transitionClass',
  'transitionDuration',
  'trigger',
  'virtualConfig',
])

const dialogForwardedProps = reactivePick(props, [
  'beforeHideFnc',
  'dense',
  'ignoreClickOutside',
  'maxHeight',
  'noBounce',
  'noClose',
  'noTransition',
  'persistent',
  'position',
  'transitionClass',
  'transitionDuration',
  'trigger',
])

const { isPopover: isMenu, isCompact } = useOverlayPresentation({
  kind: 'menu',
  minPopoverWidth: () => props.breakpoint,
  isOpen: model,
})

const noOverlay = computed(() => {
  if (!isNil(props.noOverlay)) {
    return props.noOverlay
  }

  return isMenu.value
})

// Lifecycle
onMounted(() => {
  triggerEl.value = trigger.getEl()
})

defineExpose({
  isOpen: computed(() => model.value),
  show: () => menuProxyEl.value?.show(),
  hide: (force?: boolean) => menuProxyEl.value?.hide(force),
  toggle: () => menuProxyEl.value?.toggle(),
  recomputePosition: () => {
    if (menuProxyEl.value && 'recomputePosition' in menuProxyEl.value) {
      menuProxyEl.value?.recomputePosition?.()
    }
  },
  getFloatingEl: () => menuProxyEl.value?.getFloatingEl(),
} satisfies IMenuProxyExpose)
</script>

<template>
  <slot
    name="trigger"
    :props="triggerProps"
  />

  <Menu
    v-if="isMenu"
    ref="menuProxyEl"
    v-model="model"
    v-model:virtual-dimensions="virtualDimensions"
    :role="$slots.trigger ? 'dialog' : undefined"
    :aria-label="dialogTitle"
    v-bind="mergeProps(menuForwardedProps, $attrs, $slots.trigger ? panelAttrs : {})"
    :target
    :reference-target
    :ui="mergedProps.ui"
    :no-overlay
    @hide="emits('hide')"
    @show="emits('show')"
    @before-hide="emits('beforeHide')"
    @before-show="emits('beforeShow')"
    @update:placement="emits('update:placement', $event)"
  >
    <template
      v-if="$slots.title"
      #title="slotProps"
    >
      <slot
        name="title"
        v-bind="slotProps"
      />
    </template>

    <template
      v-if="$slots.header"
      #header="{ hide }"
    >
      <slot
        name="header"
        :hide="hide"
      />
    </template>

    <template #default="{ hide }">
      <slot
        :hide="hide"
        :is-compact="isCompact"
      />
    </template>

    <template
      v-if="$slots['header-right']"
      #header-right
    >
      <slot name="header-right" />
    </template>
  </Menu>

  <Dialog
    v-else
    ref="menuProxyEl"
    v-bind="mergeProps(dialogForwardedProps, $attrs, $slots.trigger ? panelAttrs : {}, dialogRole)"
    v-model="model"
    :title="dialogTitle ?? title"
    :target="manual ? undefined : target"
    :ui="mergedProps.ui"
    :no-overlay
    @hide="emits('hide')"
    @show="emits('show')"
    @before-hide="emits('beforeHide')"
    @before-show="emits('beforeShow')"
  >
    <template
      v-if="$slots.title"
      #title="slotProps"
    >
      <slot
        name="title"
        v-bind="slotProps"
      />
    </template>

    <template
      v-if="$slots.header"
      #header="{ hide }"
    >
      <slot
        name="header"
        :hide="hide"
      />
    </template>

    <template #default="{ hide }">
      <slot
        :hide="hide"
        :is-compact="isCompact"
      />
    </template>

    <template
      v-if="$slots['header-right']"
      #header-right
    >
      <slot name="header-right" />
    </template>
  </Dialog>
</template>
