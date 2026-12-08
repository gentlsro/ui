---
title: Popups and overlays
description: Menu, MenuProxy, MenuConfirmation, Dialog, Tooltip and Notifications in the Vapor release, and how to migrate to them.
navigation: true
category: libraries
order: 2
---

# Popups and overlays

This page covers the overlay family of the UI layer in the Vapor release (2.3-vapor): Menu, MenuProxy,
MenuConfirmation, Dialog, Tooltip and Notifications. The first part is the migration guide. The second part describes
each component.

## Migration guide

The release has two breaking changes for popups:

1. A popup does not use its parent element as its trigger. It gets its trigger from the `#trigger` slot.
2. The `ui` prop is a map of class strings. The `*Class` / `*Style` callbacks are gone.

### 1. The `#trigger` slot

Before, a Menu, MenuProxy, MenuConfirmation or Tooltip opened from the element that contained it:

```vue
<Btn label="Actions">
  <MenuProxy>
    <ActionList />
  </MenuProxy>
</Btn>
```

Now the popup holds its trigger. The slot gives `props`: bind them on the trigger element. They carry the trigger
attribute and the ARIA state (`aria-haspopup`, `aria-expanded`, `aria-controls`, or `aria-describedby` for a Tooltip).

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
        <Btn icon="i-mdi:dots-vertical" v-bind="{ ...menuProps, ...tooltipProps }" />
      </template>

      More actions
    </Tooltip>
  </template>

  <ActionList />
</MenuProxy>
```

When the trigger is not a single element you control, pass it explicitly. This was already possible and does not change:

- `target`: the element that opens the popup (a Menu also uses it as its reference).
- `referenceTarget`: the element the popup is positioned against.
- `manual`: the popup opens only from `show()` / `v-model`.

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

If you leave a popup inside its old parent, it has no trigger. In development, the component writes a warning to the
console (`[Menu] No trigger …` or `[Tooltip] No trigger …`).

Dialog is not part of this change: it still opens from its `target` or its parent element.

#### The codemod

The codemod does most of the rewrite. It moves the parent element into the `#trigger` slot and binds the props on it.
It joins a menu and a tooltip on the same parent into one trigger. It skips popups that already have a `target`,
`referenceTarget` or a `#trigger` slot.

Run it from the app root. Without `--write` it only prints a diff for each file:

```bash
bun packages/UI/scripts/codemods/popup-trigger.ts app
```

```bash
bun packages/UI/scripts/codemods/popup-trigger.ts --write --report popup-trigger-report.txt app
```

The codemod does not change a case that it cannot rewrite safely. It writes these cases to the report, each with its
reason:

- the popup has an object `v-bind`, or a `v-if` / `v-else` / `v-show` / `v-for`;
- the parent is the template root, a `<template>` or a `<slot>`, or a popup itself;
- the parent has a `v-for`, a `v-slot` or an object `v-bind`;
- the parent holds more than two popups, or two of one kind.

Fix these cases by hand, usually with a `#trigger` slot on a smaller element or with `target` / `referenceTarget`.

The guard fails when a popup is still inside its would-be trigger:

```bash
bun packages/UI/scripts/guards/popup-trigger.ts app
```

### 2. The `ui` class map

Each component has a `tv()` theme (`menu.theme.ts`, `dialog.theme.ts`, …). The `ui` prop and the app config's
`<component>.props.ui` give extra classes for the theme's slots. A class that conflicts with a default replaces it
(tailwind-merge), so `defaults.all` is not necessary.

```vue
<!-- Before -->
<Menu :ui="{ contentClass: ({ defaults }) => `${defaults.all} gap-2 !p-0` }" />

<!-- After -->
<Menu :ui="{ content: 'gap-2 p-0' }" />
```

The `*Style` callbacks have no replacement in `ui`. Use classes (arbitrary values are fine), or `style` on the component.

```vue
<!-- Before -->
<Dialog :ui="{ dialogStyle: () => ({ width: '240px', height: '120px' }) }" />

<!-- After -->
<Dialog :ui="{ base: 'h-30 w-60' }" />
```

| Component | Before | After |
| --- | --- | --- |
| Menu | `menuClass`, `contentClass`, `headerClass`, `titleClass`, `overlayClass` | `base`, `content`, `header`, `title`, `overlay` (also `arrow`, `close`) |
| Dialog | `backdropClass`, `wrapperClass`, `dialogClass`, `headerClass`, `titleClass`, `contentClass` | `overlay`, `wrapper`, `base`, `header`, `title`, `content` (also `close`) |
| MenuProxy | Menu and Dialog keys | the Menu and Dialog slots, one map for both |
| MenuConfirmation | `confirmBtnClass`, `confirmationTextClass` (+ Menu keys) | `confirmBtn`, `confirmationText` (+ the Menu / Dialog slots) |
| Tooltip | `containerClass`, `contentClass`, `titleClass`, `descriptionClass`, `arrowClass` | `base`, `content`, `title`, `description`, `arrow` |
| NotificationRow | `containerClass`, `titleRowClass`, `iconClass`, `titleClass`, `titleTextClass`, `subtitleClass`, `subtitleItemClass`, `counterClass` | `base`, `titleRow`, `icon`, `title`, `titleText`, `subtitle`, `subtitleItem`, `counter` (also `close`) |
| Notifications | `containerClass` | `base` |

### 3. Selectors and state

The parts carry `data-slot` and the state carries `data-state`. Use them in CSS and tests, not the old classes:

| Before | After |
| --- | --- |
| `.menu[data-open="true"]` | `.menu[data-state="open"]` |
| `.menu-header`, `.dialog__header` | `[data-slot="header"]` |
| `.dialog__header-title` | `[data-slot="title"]` |
| `.menu__content`, `.dialog__content` | `[data-slot="content"]` |
| `.menu-overlay.is-active`, `.backdrop.is-active` | `.floating-overlay[data-state="open"]` |
| `.tooltip__content-title` | `[role="tooltip"] [data-slot="title"]` |
| `.notifications`, `.notification-row` | `[data-slot="notifications"]`, `[data-slot="notification"]` |
| `.dialog.is-modeless` | `.dialog-layer[data-modeless]` |
| `has-tooltip`, `tooltip-hovered` on the trigger | removed: use `aria-describedby` |

The functional marker classes stay: `.menu`, `.dialog`, `.dialog__wrapper`, `.dialog-layer`, `.floating-element` and
`.floating-overlay`.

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

- **Trigger:** `target`, or its parent element, or `manual` with `v-model` / `show()`.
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
