<script setup lang="ts">
// Types
import type { IDrawerProps } from '../Drawer/types/drawer-props.type'
import type { IDialogProps } from '../Dialog/types/dialog-props.type'

// Store
import { useTableStore } from './stores/table.store'

// The trigger stays in the toolbar's flow, the drawer next to it is fixed
defineOptions({ inheritAttrs: false })

// Store
const {
  visibleColumns: visibleColumnsStore,
  nonHelperColumns,
  columnSelectionDialogProps,
  columnSelectionDrawerProps,
  classes,
} = useTableStore()

// Layout
const isOpen = ref(false)
const hasMountedDrawer = ref(false)
const triggerId = useId()

// The drawer renders outside the table, where its anchor's overlays do (the
// open modal dialog the table is in, else the body), so the table's keyboard
// handling and element lookups never reach into it
const layerHost = shallowRef<HTMLElement | 'body'>('body')

useLayerHostFallback(layerHost)

// In a dialog it stacks with the dialog's own layers: at the topmost one's
// z-index and after it in the DOM, below the menus opened from it later
const hostZIndex = ref<number>()

function getHostZIndex(host: HTMLElement | 'body') {
  if (host === 'body') {
    return undefined
  }

  const zIndexes = [...host.querySelectorAll(':scope > .floating-element, :scope > .floating-overlay')]
    .map(el => Number.parseFloat(getComputedStyle(el).zIndex))
    .filter(Number.isFinite)

  return zIndexes.length ? Math.max(...zIndexes) : undefined
}

const interactiveNonHelperColumns = computed(() => {
  return nonHelperColumns.value.filter(col => !col.nonInteractive)
})

const visibleNonHelperColumns = computed(() => {
  return visibleColumnsStore.value.filter(col => !col.isHelperCol)
})

// The selection used to open in a Dialog: the deprecated
// `columnSelectionDialogProps` that still make sense for a drawer carry over
const legacyDialogProps = computed(() => columnSelectionDialogProps.value ?? {})

/** The title, unless it is missing, empty or `false` */
function resolveTitle(title: IDrawerProps['title'] | IDialogProps['title']) {
  const resolved = typeof title === 'function' ? title() : title

  return resolved ? String(resolved) : undefined
}

// The selection renders its own header, so the title goes there only once
const title = computed(() => {
  return resolveTitle(columnSelectionDrawerProps.value?.title)
    ?? resolveTitle(legacyDialogProps.value.title)
})

const drawerProps = computed<Partial<IDrawerProps>>(() => {
  const {
    ignoreClickOutside = [],
    title: _title,
    width: _width,
    ...drawerProps
  } = columnSelectionDrawerProps.value ?? {}

  return {
    side: 'right',
    fullHeight: true,
    closeOnClickOutside: !legacyDialogProps.value.persistent,
    // Escape reaches the drawer only while no menu or dialog is open above it
    closeOnEscape: true,
    noTransition: legacyDialogProps.value.noTransition,
    resizableConfig: { enabled: true },
    ...drawerProps,
    // The trigger toggles the drawer itself
    ignoreClickOutside: [
      ...(legacyDialogProps.value.ignoreClickOutside ?? []),
      ...ignoreClickOutside,
      `[data-column-selection-trigger="${triggerId}"]`,
    ],
  }
})

// Resizing changes the width until the configured one changes
const drawerWidth = ref(columnSelectionDrawerProps.value?.width ?? 640)

watch(() => columnSelectionDrawerProps.value?.width, width => {
  if (!isNil(width)) {
    drawerWidth.value = width
  }
})

async function handleOpen(anchor: EventTarget | null) {
  layerHost.value = resolveLayerHost(anchor)
  hostZIndex.value = getHostZIndex(layerHost.value)

  // Mounted on the first open; it starts closed for a frame, so it slides in
  if (!hasMountedDrawer.value) {
    hasMountedDrawer.value = true
    await nextTick()
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  }

  isOpen.value = true
}

// Closing (Cancel, Escape, the close button, a press outside) drops the draft;
// the legacy dialog's `beforeHideFnc` may still keep it open. A close asked
// while one waits for it is the same close.
let pendingClose: Promise<void> | undefined

function handleClose() {
  pendingClose ??= (async () => {
    try {
      const canHide = await (legacyDialogProps.value.beforeHideFnc?.() ?? true)

      if (canHide) {
        isOpen.value = false
      }
    } finally {
      pendingClose = undefined
    }
  })()

  return pendingClose
}

const model = computed({
  get: () => isOpen.value,
  set: (value: boolean) => {
    if (value) {
      isOpen.value = true
    } else {
      handleClose()
    }
  },
})

function handleToggle(ev: MouseEvent) {
  if (isOpen.value) {
    handleClose()
  } else {
    handleOpen(ev.currentTarget)
  }
}

// Focus: the selection takes it on open; closing from inside gives it back to
// the trigger (the closed drawer is hidden, so the focus would be lost)
const triggerRef = useTemplateRef<{ focus: (options?: FocusOptions) => void }>('triggerRef')
const selectionRef = useTemplateRef<{ element: HTMLElement | null }>('selectionRef')
let shouldReturnFocus = false

watch(isOpen, open => {
  if (!open) {
    shouldReturnFocus = !!selectionRef.value?.element?.contains(document.activeElement)
  }
}, { flush: 'sync' })

watch(isOpen, open => {
  if (!open && shouldReturnFocus) {
    shouldReturnFocus = false
    triggerRef.value?.focus({ preventScroll: true })
  }
}, { flush: 'post' })
</script>

<template>
  <Btn
    ref="triggerRef"
    icon="i-lucide:columns-3"
    :aria-label="$t('general.column', 2)"
    aria-haspopup="dialog"
    :aria-expanded="isOpen"
    :data-state="isOpen ? 'open' : 'closed'"
    :data-column-selection-trigger="triggerId"
    class="table-toolbar-btn self-center px-2!"
    :class="[classes.toolbarBtn, isOpen ? 'bg-primary/12 text-primary' : undefined]"
    no-uppercase
    size="sm"
    data-cy="columns-button"
    v-bind="$attrs"
    @click="handleToggle"
  >
    <!-- Label -->
    <div class="hidden items-center gap-1 @2xl:flex">
      <span class="text-xs">
        {{ $t('general.column', 2) }}
      </span>

      <span class="text-[0.625rem]">
        ({{ visibleNonHelperColumns.length }}/{{ interactiveNonHelperColumns.length }})
      </span>
    </div>

    <div class="i-lucide:chevron-down hidden size-3.5 shrink-0 opacity-60 max-lg:absolute max-lg:-bottom-1.5 max-lg:left-1/2 max-lg:flex max-lg:-translate-x-1/2" />
  </Btn>

  <Teleport
    v-if="hasMountedDrawer"
    :to="layerHost"
  >
    <Drawer
      v-bind="drawerProps"
      v-model="model"
      v-model:width="drawerWidth"
      :ui="{
        containerClass: ({ defaults }) => `${defaults.all} gap-0! overflow-hidden`,
        ...drawerProps.ui,
      }"
      data-slot="column-selection-drawer"
      :style="layerHost !== 'body' && hostZIndex ? { zIndex: hostZIndex } : undefined"
      role="dialog"
      :aria-label="title || $t('table.customizeColumns')"
    >
      <TableColumnSelection
        ref="selectionRef"
        :is-open="isOpen"
        :title
        @submit="isOpen = false"
        @close="handleClose"
      />
    </Drawer>
  </Teleport>
</template>
