---
title: Popups and overlays
description: Menu, MenuProxy, MenuConfirmation, Dialog, Tooltip and Notifications in the Vapor release.
navigation: true
category: libraries
order: 2
---

# Popups and overlays

This page covers the overlay family of the UI layer in the Vapor release (3.0): Menu, MenuProxy,
MenuConfirmation, Dialog, Tooltip and Notifications. To migrate from 2.3 (the `#trigger` slot, the `ui` class maps and
the new selectors), see [Upgrading to 3.0](./migration-3.0.md#popups-and-overlays).

## Triggers

A Dialog, Menu, MenuProxy, MenuConfirmation or Tooltip gets its trigger from the `#trigger` slot. The slot gives `props`: bind
them on the trigger element. They carry the trigger attribute and the ARIA state (`aria-haspopup`, `aria-expanded`,
`aria-controls`, or `aria-describedby` for a Tooltip).

```vue
<MenuProxy>
  <template #trigger="{ props }">
    <Btn label="Actions" v-bind="props" />
  </template>

  <ActionList />
</MenuProxy>
```

A trigger can open a menu and show a tooltip. Put the tooltip inside the menu's slot and merge both sets of props:

```vue
<MenuProxy>
  <template #trigger="{ props: menuProps }">
    <Tooltip>
      <template #trigger="{ props: tooltipProps }">
        <Btn icon="i-lucide:ellipsis-vertical" v-bind="{ ...menuProps, ...tooltipProps }" />
      </template>

      More actions
    </Tooltip>
  </template>

  <ActionList />
</MenuProxy>
```

When the trigger is not a single element you control, pass it explicitly:

- `target`: the element that opens the popup (a Menu also uses it as its reference).
- `referenceTarget`: the element the popup is positioned against.
- `manual` on Menu and MenuProxy limits opening to code. Dialog has no `manual` prop.

```vue
<script setup lang="ts" vapor>
const rowEl = useTemplateRef('rowEl')
</script>

<template>
  <li ref="rowEl">
    {{ item.label }}
  </li>

  <Menu :target="rowEl" :reference-target="rowEl">
    <ItemEdit :item />
  </Menu>
</template>
```

A Menu or Tooltip without a trigger, `target`, `referenceTarget` or `virtualConfig` warns in development (`[Menu] No trigger …`
or `[Tooltip] No trigger …`). Dialog needs no trigger when controlled.

Each component has a `tv()` theme (`menu.theme.ts`, `dialog.theme.ts`, …). The `ui` prop and the app config's
`<component>.props.ui` give extra classes for the theme's slots; a class that conflicts with a default replaces it
(tailwind-merge). The parts carry `data-slot` and the state `data-state`. The functional marker classes `.menu`,
`.dialog`, `.dialog__wrapper`, `.dialog-layer`, `.floating-element` and `.floating-overlay` stay.

## Components

### Menu

A floating panel anchored to its trigger.

- **Trigger:** the `#trigger` slot, or `target` / `referenceTarget`, or `virtualConfig` for a position without an
  element (a context menu). `trigger` sets the event (`click` by default, or `contextmenu`).
- **Slots:** `#trigger`, `default`, `#header`, `#title`.
- **`ui` slots:** `base` (the panel), `overlay`, `arrow`, `header`, `title`, `close`, `content`.
- **Data attributes:** `data-slot="menu"`, `data-state="open"` (then `closed` while it leaves), `data-placement`,
  `data-cover`, `data-bounce` during the bounce animation.

### MenuProxy

A Menu on wide screens and a Dialog below `breakpoint` (`sm` by default). It takes the props of both.

- **Trigger:** the `#trigger` slot or `target`. It renders the slot once and gives the element to the Menu or the
  Dialog.
- **`ui` slots:** the Menu slots and the Dialog slots, in one map.

### MenuConfirmation

A MenuProxy that asks the user to confirm an action.

- **Trigger:** the `#trigger` slot or `target` / `referenceTarget`.
- **Slots:** `#trigger`, `default` (replaces the confirmation text), `#prepend`, `#append`.
- **`ui` slots:** `confirmationText`, `confirmBtn`, and the Menu / Dialog slots, which go on to the MenuProxy. The panel
  is at least `min-w-60`.
- **Data attributes:** `data-slot="confirmation-text"`, `data-slot="confirm-btn"`.

### Dialog

A modal (or modeless with `noOverlay`) native `<dialog>` layer.

Use `v-model` for a selected record, or bind `#trigger` props to one focusable button. The button exposes
`aria-haspopup="dialog"`, `aria-expanded` and, while open, `aria-controls`. Give the dialog a descriptive title.
The parent never toggles the dialog. For an external opener, pass `target` instead of the slot. The default event
is `click`, or set `trigger="contextmenu"` for a context menu. Exposed `show()`, `hide(force?)`, `toggle()`,
`isOpen` and `getFloatingEl()` also work without a trigger.

```vue
<script setup lang="ts">
const open = ref(false)
const { createDialog, dialogs } = useDialog()
</script>

<template>
  <Btn label="Details" @click="open = true" />
  <Dialog v-model="open" title="Member profile">
    <Btn label="Close" @click="open = false" />
  </Dialog>

  <Dialog title="Edit member">
    <template #trigger="{ props }">
      <Btn label="Edit" v-bind="props" />
    </template>
    <MemberForm />
  </Dialog>

  <Btn label="Team info" @click="createDialog({ title: 'Team info' })" />
  <DialogHost :dialogs>
    <template #default="{ hide }">
      <Btn label="Done" @click="hide()" />
    </template>
  </DialogHost>
</template>
```

Render one DialogHost under the owner of the list. The handle returned by `createDialog()` also exposes
`close()`, which respects `beforeHideFnc`. Escape and outside presses reach the topmost overlay first.
After closing, focus returns to the opener if it is still connected and nothing else took focus.

- **`ui` slots:** `overlay`, `wrapper`, `base` (the dialog box, `h-120 w-100` by default), `header`, `title`, `close`,
  `content`.
- **Variants:** `position` (`center`, `top`, `bottom`, `left`, `right`), `dense`.
- **Data attributes:** `data-slot="wrapper"` with `data-state` and `data-position`, `data-slot="dialog"`,
  `data-modeless` on the layer.

### Tooltip

A text bubble for its trigger. All tooltips share one bubble in TooltipHost.

- **Trigger:** the `#trigger` slot or `referenceTarget`. `mode` is `hover` (default) or `click`.
- **Slots:** `#trigger`, `default` with `content-class`, `title-class` and `description-class` for a custom layout.
- **`ui` slots:** `base`, `arrow`, `content`, `title`, `description`.
- **Data attributes:** `data-slot="tooltip"`, `data-state="open"`, `data-side`; the bubble has `role="tooltip"` and its
  id is the trigger's `aria-describedby` while it shows.

### Notifications

The notification stack (`Notifications`) and its rows (`NotificationRow`).

- **`ui` slots:** Notifications `base`; NotificationRow `base`, `titleRow`, `icon`, `title`, `titleText`, `close`,
  `subtitle`, `subtitleItem`, `counter`.
- **Variants:** Notifications `placement`; NotificationRow `type` (the colour role of the title).
- **Data attributes:** `data-slot="notifications"`, `data-slot="notification"` with `data-type`, `data-bounce` when a
  repeated notification bounces.
