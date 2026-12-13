<script setup lang="ts">
// Types
import type { IAnchoredMenuBtnProps } from './types/anchored-menu-btn-props.type'
import type { IMenuProxyExpose } from '../MenuProxy/types/menu-proxy-props.type'
import type { PopupPlacement } from '../../composables/usePopupPosition'

// Theme
import { cn } from '../../theme/tv'
import { anchoredMenuBtnTheme } from './anchored-menu-btn.theme'

// Composables
import { useOverlayPresentation } from '../../composables/useOverlayPresentation'

type IBtnExpose = {
  getElement: () => HTMLElement | null | undefined
  focus: (options?: FocusOptions) => void
}

type Side = 'top' | 'bottom'
type Align = 'start' | 'end'

const props = withDefaults(defineProps<IAnchoredMenuBtnProps>(), {
  ...getComponentProps('anchoredMenuBtn'),
})

const emits = defineEmits<{
  (e: 'show'): void
  (e: 'hide'): void
}>()

const slots = defineSlots<{
  'default'?: (props: { hide: () => void, isCompact: boolean }) => any
  'label'?: () => any
  'tooltip'?: () => any
  'header-start'?: () => any
  'header'?: () => any
}>()

const isOpen = defineModel<boolean>({ default: false })

// Utils
const mergedProps = computed(() => {
  return getComponentMergedProps('anchoredMenuBtn', props)
})

// The same choice the MenuProxy makes: on a small screen it's a dialog and
// the button stays where it is
const { isPopover } = useOverlayPresentation({
  kind: 'menu',
  minPopoverWidth: () => {
    return mergedProps.value.menuProps?.breakpoint ?? getComponentProps('menuProxy').breakpoint ?? 'sm'
  },
  isOpen,
})

// Elements
const menuEl = useTemplateRef<IMenuProxyExpose>('menuEl')
const btnEl = useTemplateRef<IBtnExpose>('btnEl')
const copyEl = useTemplateRef<IBtnExpose>('copyEl')
const anchorEl = useTemplateRef<HTMLDivElement>('anchorEl')

const getBtnElement = () => btnEl.value?.getElement() ?? undefined

const { width: btnWidth, height: btnHeight } = useElementSize(
  getBtnElement,
  undefined,
  { box: 'border-box' },
)

// Button
const btnSize = computed(() => props.size ?? mergedProps.value.btnProps?.size)

// (an icon-only button is named after the menu)
const hasLabel = computed(() => !!mergedProps.value.btnProps?.label || !!slots.label)

const accessibleName = computed(() => {
  return mergedProps.value.btnProps?.['aria-label'] ?? (hasLabel.value ? undefined : props.title)
})

// The button's visible text, read when the menu opens (a `label` slot has no
// string to name the close button or the panel with)
const btnText = ref<string>()

const visibleLabel = computed(() => {
  const label = mergedProps.value.btnProps?.label

  if (typeof label === 'string' || typeof label === 'number') {
    return String(label)
  }

  return hasLabel.value ? btnText.value || undefined : undefined
})

// The copy in the menu looks the same and closes it
const copyProps = computed(() => ({
  ...mergedProps.value.btnProps,
  'tooltip': undefined,
  'data-testid': undefined,
  'aria-label': accessibleName.value,
}))

const isNoClose = computed(() => !!props.noClose || !!mergedProps.value.menuProps?.noClose)

// Opening from the button's end corner, the title comes first and the
// button's place closes the menu instead of a second close button between
// the title and the copy: a labeled button keeps its label with the close
// icon, an icon-only one becomes a close button
const isCopyClose = computed(() => align.value === 'end' && !isNoClose.value)

// (its name still includes the visible label: "Close Priority")
function closeLabel(close: string) {
  const label = visibleLabel.value ?? props.title

  return label ? `${close} ${label}` : close
}

// Its exact size, even when the original is stretched by its container. A
// label-only button that becomes the close button gains the close icon, so it
// may grow past the original instead of truncating its label
const isCopyGrowing = computed(() => isCopyClose.value && hasLabel.value)

const copyStyle = computed(() => ({
  [isCopyGrowing.value ? 'minWidth' : 'width']: `${btnWidth.value}px`,
  height: `${btnHeight.value}px`,
}))

// Placement
// The menu opens over the button: the copy's place in the row starts exactly
// where the button is. The side the menu landed on (it flips when there isn't
// room) and the end it's aligned to (it switches when the menu would run past
// the viewport) decide the corner
const COLLISION_PADDING = 8

const preferred = computed(() => {
  const [side, align] = props.placement.split('-') as [Side, Align]

  return { side, align }
})

const resolvedAlign = ref<Align>()
const landedSide = ref<Side>()
const menuBorder = ref(1)

// When the viewport pushes the menu sideways, the copy moves along the row to
// stay over the button
const anchorShift = ref(0)

const align = computed(() => resolvedAlign.value ?? preferred.value.align)
const side = computed(() => landedSide.value ?? preferred.value.side)

const menuPlacement = computed(() => `${preferred.value.side}-${align.value}` as PopupPlacement)

// A negative gap moves the menu back over the button: its row sits flush with
// it, the menu's border just outside
const menuOffset = computed(() => ({
  mainAxis: -(btnHeight.value + menuBorder.value),
  crossAxis: -menuBorder.value,
}))

function isRtl(el: Element) {
  return getComputedStyle(el).direction === 'rtl'
}

/** The preferred end, unless the menu would run past the viewport from it and fits from the other one */
function resolveAlign(btnRect: DOMRect, menuWidth: number, rtl: boolean): Align {
  const viewportWidth = document.documentElement.clientWidth

  const fits = (candidate: Align) => {
    const growsRight = (candidate === 'start') !== rtl

    return growsRight
      ? btnRect.left - menuBorder.value + menuWidth <= viewportWidth - COLLISION_PADDING
      : btnRect.right + menuBorder.value - menuWidth >= COLLISION_PADDING
  }

  const other: Align = preferred.value.align === 'start' ? 'end' : 'start'

  if (fits(preferred.value.align) || !fits(other)) {
    return preferred.value.align
  }

  return other
}

// Every settle and every close starts a new run: a settle still waiting when
// the menu closes, or when a newer one starts, stops instead of writing over
let settleRun = 0

/** Lines the menu up with the button, then lets it grow out of it */
async function settle(options?: { reveal?: boolean }) {
  const run = ++settleRun
  const isStale = () => run !== settleRun || !isOpen.value || !isPopover.value

  await nextTick()

  const floatingEl = menuEl.value?.getFloatingEl()
  const btnElement = getBtnElement()

  if (isStale() || !floatingEl || !btnElement) {
    return
  }

  const rtl = isRtl(floatingEl)
  menuBorder.value = Number.parseFloat(getComputedStyle(floatingEl).borderTopWidth) || 0
  anchorShift.value = 0
  resolvedAlign.value = resolveAlign(btnElement.getBoundingClientRect(), floatingEl.offsetWidth, rtl)

  await nextTick()

  if (isStale()) {
    return
  }

  menuEl.value?.recomputePosition()
  landedSide.value = floatingEl.getAttribute('data-side') === 'top' ? 'top' : 'bottom'

  await nextTick()

  if (isStale()) {
    return
  }

  const anchor = anchorEl.value

  // (the edges the menu is aligned by: a close copy can be wider than the button)
  if (anchor && !props.btnHidden) {
    const btnRect = btnElement.getBoundingClientRect()
    const anchorRect = anchor.getBoundingClientRect()
    const isAnchorLeft = (align.value === 'start') !== rtl
    const shift = isAnchorLeft ? btnRect.left - anchorRect.left : anchorRect.right - btnRect.right

    anchorShift.value = Math.max(0, Math.round(shift))
  }

  if (options?.reveal) {
    await nextTick()

    if (!isStale()) {
      reveal(floatingEl)
    }
  }
}

// Opening
/** Grows the menu out of the button's place, unless motion is reduced */
function reveal(floatingEl: HTMLElement) {
  const anchor = anchorEl.value
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (props.noTransition || prefersReducedMotion || !anchor || typeof floatingEl.animate !== 'function') {
    return
  }

  const menuRect = floatingEl.getBoundingClientRect()
  const anchorRect = anchor.getBoundingClientRect()
  const copyElement = copyEl.value?.getElement()
  const radius = copyElement ? getComputedStyle(copyElement).borderTopLeftRadius : '0px'

  const inset = [
    anchorRect.top - menuRect.top,
    menuRect.right - anchorRect.right,
    menuRect.bottom - anchorRect.bottom,
    anchorRect.left - menuRect.left,
  ].map(value => `${Math.max(0, value)}px`).join(' ')

  // (it ends past the menu's edges, so its shadow isn't clipped)
  floatingEl.animate(
    [
      { clipPath: `inset(${inset} round ${radius})` },
      { clipPath: 'inset(-2rem -2rem -2rem -2rem round 0px)' },
    ],
    { duration: 240, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
  )
}

// The focus follows the button into the menu and back
let shouldFocusCopy = false
let shouldReturnFocus = false

function handleBeforeHide() {
  const floatingEl = menuEl.value?.getFloatingEl()
  shouldReturnFocus = !!floatingEl?.contains(document.activeElement)
}

// (each opening and closing; a later one cancels what an earlier one still waits for)
let toggleRun = 0

watch(isOpen, async open => {
  const run = ++toggleRun

  if (open) {
    shouldFocusCopy = !!getBtnElement()?.contains(document.activeElement)
    btnText.value = getBtnElement()?.textContent?.trim()
    await settle({ reveal: true })

    if (shouldFocusCopy && run === toggleRun && isOpen.value && isPopover.value) {
      copyEl.value?.focus({ preventScroll: true })
    }

    return
  }

  settleRun++
  resolvedAlign.value = undefined
  landedSide.value = undefined
  anchorShift.value = 0

  if (shouldReturnFocus) {
    shouldReturnFocus = false
    await nextTick()

    if (run === toggleRun) {
      btnEl.value?.focus({ preventScroll: true })
    }
  }
}, { flush: 'post' })

// A live flip (the page scrolled) moves the copy to the other row
function handlePlacement(placement: PopupPlacement) {
  if (isOpen.value && isPopover.value) {
    landedSide.value = placement.startsWith('top') ? 'top' : 'bottom'
  }
}

if (import.meta.client) {
  useEventListener(window, 'resize', () => {
    if (isOpen.value) {
      settle()
    }
  }, { passive: true })
}

function toggle() {
  isOpen.value = !isOpen.value
}

function close() {
  menuEl.value?.hide()
}

defineExpose({
  toggle,
  close,
  show: () => {
    isOpen.value = true
  },
  getElement: getBtnElement,
})

// Styles
const anchorStyle = computed(() => {
  const size = props.btnHidden ? {} : copyStyle.value

  if (!anchorShift.value) {
    return size
  }

  const rtl = getBtnElement() ? isRtl(getBtnElement()!) : false
  const isAnchorLeft = (align.value === 'start') !== rtl

  return {
    ...size,
    [isAnchorLeft ? 'marginLeft' : 'marginRight']: `${anchorShift.value}px`,
  }
})

// The panel's name: the title in its row, else the title or the button's label
// (the menu's own title isn't rendered next to the copy). A name given in
// `menuProps` wins
const titleId = useId()

const panelNameAttrs = computed(() => {
  const menuProps = mergedProps.value.menuProps

  if (menuProps?.['aria-label'] || menuProps?.['aria-labelledby']) {
    return {}
  }

  if (isPopover.value && props.title && !slots.header) {
    return { 'aria-labelledby': titleId }
  }

  const label = props.title ?? visibleLabel.value ?? accessibleName.value

  return label ? { 'aria-label': label } : {}
})

// (as a dialog on a small screen it's as tall as its items, not the dialog's default height)
const menuUi = computed(() => {
  const own = mergedProps.value.menuProps?.ui as Record<string, string> | undefined

  return { ...own, base: cn(isPopover.value ? undefined : 'h-auto', own?.base) }
})

const ui = computed(() => {
  const own = mergedProps.value?.ui
  const theme = anchoredMenuBtnTheme({ side: side.value, align: align.value })

  return {
    base: theme.base({ class: own?.base }),
    row: theme.row({ class: own?.row }),
    anchor: theme.anchor({ class: own?.anchor }),
    title: theme.title({ class: own?.title }),
    close: theme.close({ class: own?.close }),
    body: theme.body({ class: own?.body }),
  }
})
</script>

<template>
  <MenuProxy
    ref="menuEl"
    v-bind="{ ...panelNameAttrs, ...mergedProps.menuProps }"
    v-model="isOpen"
    :ui="menuUi"
    :title="isPopover ? undefined : title"
    :placement="menuPlacement"
    :offset="menuOffset"
    :cover="false"
    :no-close="isNoClose"
    no-arrow
    no-uplift
    no-transition
    dense
    @before-hide="handleBeforeHide"
    @show="emits('show')"
    @hide="emits('hide')"
    @update:placement="handlePlacement"
  >
    <template #trigger="{ props: triggerProps }">
      <Btn
        ref="btnEl"
        v-bind="{ ...mergedProps.btnProps, ...triggerProps }"
        :size="btnSize"
        :aria-label="accessibleName"
        data-slot="anchored-menu-btn"
        :data-state="isOpen ? 'open' : 'closed'"
        :class="{ invisible: isOpen && isPopover }"
      >
        <template
          v-if="$slots.label"
          #label
        >
          <slot name="label" />
        </template>

        <template
          v-if="$slots.tooltip && !isOpen"
          #tooltip
        >
          <slot name="tooltip" />
        </template>
      </Btn>
    </template>

    <template #default="{ hide, isCompact }">
      <div
        data-slot="anchored-menu-panel"
        :data-side="side"
        :data-align="align"
        :class="ui.base"
      >
        <!-- The row holding the button's copy, a title and the close button -->
        <div
          v-if="!isCompact"
          data-slot="row"
          :class="ui.row"
        >
          <div
            ref="anchorEl"
            data-slot="anchor"
            :class="ui.anchor"
            :style="anchorStyle"
          >
            <slot
              v-if="btnHidden"
              name="header-start"
            />

            <!-- A labeled button keeps its label, its icon turns into the close icon -->
            <Btn
              v-else-if="isCopyClose && hasLabel"
              ref="copyEl"
              v-bind="copyProps"
              icon="i-lucide:x"
              :size="btnSize"
              :aria-label="closeLabel($t('general.close'))"
              data-slot="close"
              :style="copyStyle"
              @click="hide()"
            >
              <template
                v-if="$slots.label"
                #label
              >
                <slot name="label" />
              </template>
            </Btn>

            <Btn
              v-else-if="isCopyClose"
              ref="copyEl"
              :aria-label="$t('general.close')"
              :size="btnSize"
              preset="CLOSE"
              data-slot="close"
              :style="{ width: `${btnHeight}px`, height: `${btnHeight}px` }"
              :class="ui.close"
              @click="hide()"
            />

            <Btn
              v-else
              ref="copyEl"
              v-bind="copyProps"
              :size="btnSize"
              :aria-expanded="true"
              data-slot="anchored-menu-btn-copy"
              :style="copyStyle"
              @click="hide()"
            >
              <template
                v-if="$slots.label"
                #label
              >
                <slot name="label" />
              </template>
            </Btn>
          </div>

          <slot name="header">
            <span
              v-if="title"
              :id="titleId"
              data-slot="title"
              :class="ui.title"
            >
              {{ title }}
            </span>
          </slot>

          <Btn
            v-if="!isNoClose && !isCopyClose"
            size="xm"
            preset="CLOSE"
            data-slot="close"
            :class="ui.close"
            @click="hide()"
          />
        </div>

        <div
          data-slot="body"
          :class="ui.body"
        >
          <slot
            :hide
            :is-compact="isCompact"
          />
        </div>
      </div>
    </template>
  </MenuProxy>
</template>
