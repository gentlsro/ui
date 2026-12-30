---
title: Upgrading to 3.0
description: Every breaking change of the 3.0 release of @gentl/ui and @gentl/utilities, and how to migrate.
navigation: true
category: libraries
order: 3
---

# Upgrading to 3.0

This page lists every breaking change between `2.3` and `3.0` of `@gentl/ui` and `@gentl/utilities`, with
the steps to migrate. Changes that already landed on `2.3` are in the CHANGELOG. If you come from v2.1, do
[those steps](../../CHANGELOG.md#coming-from-v21) first; the rest is under
[Already on 2.3](../../CHANGELOG.md#already-on-23).

Two pages go deeper: [Popups and overlays](./popups.md) describes each overlay component, and the
[Temporal reference](../../../Utilities/docs/date-migration.md) maps every dayjs call to Temporal (the Utilities
layer's `docs/date-migration.md`; the link works in a checkout that holds both layers, such as app-playground).

## Upgrade checklist

Do these in order. Each step links to its section.

1. Check the [Nuxt and Vue versions](#runtime).
2. Replace [UnoCSS with Tailwind 4](#unocss-is-replaced-by-tailwind-4): remove UnoCSS, move attributify into
   `class` and the theme into `app/css/tailwind.css`.
3. Run the three codemods, then fix by hand what they report:
   - `bun packages/UI/scripts/codemods/popup-trigger.ts --write --report popup-trigger-report.txt app`
     ([popup triggers](#popups-open-from-their-trigger-slot))
   - `node packages/Utilities/scripts/dayjs-to-temporal.mjs --write app` ([dates](#dates-native-temporal))
   - `bun packages/UI/scripts/codemods/use-validation.ts --write app` ([form validation](#form-validation))
4. Replace the [lodash names](#lodash) that are no longer auto-imported.
5. Rewrite [`ui` callbacks as class maps](#ui-is-a-map-of-class-strings), and update CSS and test selectors that use
   [hook classes](#state-classes-became-data-attributes).
6. Give every persisted Table a [`storage-key`](#table), and move `loadMetaData` into `loadData`.
7. Check every place where a [date leaves the app](#serialized-dates) (APIs, JSON, saved data).
8. Check [form validation](#form-validation) for renamed composables (`useValidation`), shared scopes and transformed schemas.
9. Run the type checker. The new types catch most of what is left.

## Form validation

`useZod`, `useArk` and `useValidationResult` are replaced by a single
`useValidation` composable, and `IArkResult` / `IZodNewResult` are replaced by
`ValidationMeta`. Run `bun packages/UI/scripts/codemods/use-validation.ts --write app`
to rewrite calls, types and explicit imports, then run the type checker to catch
any stale auto-imported names (a leftover auto-imported name in a `.vue` file
still builds and only fails with a `ReferenceError` at runtime).

`useValidation` keeps the same submit and reset methods. `validate()`
returns structured errors and `validation.validate()` returns messages.
Both submit the whole scope.

- Type form state and field paths using `z.input<typeof schema>` or
  `typeof schema.inferIn`. Apply transforms separately when saving.
- For Zod fields using `z.preprocess`, pass `computed(() => value.value)`
  when the field comes from a getter. A bare function is passed through
  to the preprocessor as data. Whole-model getters work as before.
- An explicit empty string, zero, false, null or undefined now reaches the
  parser. Omit `state` to register only a schema, or omit `schema` (for example
  `useValidation({ scope })`) to create a scope controller. Note that passing an
  explicit `{ schema: undefined }` registers an inactive owner (suspended until
  its schema ref becomes defined) rather than a controller. Read root errors
  with `validation.getMeta()`.
- `validation.getMeta()` on an owner now reads that owner's errors. To list
  every error in the scope, use `validation.getMeta(undefined, { local: false })`.
  Give independent forms different scopes. Use `useValidation({ scope })`
  for a parent that submits multiple children together.
- A newly mounted owner starts with hidden errors, even after an earlier
  submission. Set `immediate: true` to reveal its errors on mount.
- Zod required markers follow missing-key semantics. A key accepting
  `undefined` can still be required. Use `.optional()` for an omittable key
  or bind `:required="false"` to override only its label.
- Use the public composables to register schemas. Direct writes to the
  internal store's `validationParts` array bypass caching and disposal.
  For scopes without owners, read `validate().errors` or use
  `errorsStructure.value.byScope[scope] ?? []`.

See the [examples and supported state shapes](../../README.md#form-validation).

## Runtime

- **Nuxt 4.7 or 5 and Vue 3.6.** Hosts can stay on Nuxt 4.7 with Nitro 2 or move to Nuxt 5 with Nitro 3.
  Install `vue-router@^5.5.1` in the host app. Keep the Vue runtime, compiler and overrides on the same version (`^3.6.0-rc.17`).
  UI components compile as VDOM and need no `vue.vapor` setting.
- **Nuxt 4.7 defaults.** UI, ExtendedUI and Utilities now leave the compatibility version to the host.
  Apps that inherited version 5 defaults, such as typed route fetches, can preserve them with
  `future: { compatibilityVersion: 5 }` in the app's Nuxt config. In that mode, set
  `experimental: { nitroAutoImports: true }` if the app uses Nitro auto-imports. The layers also
  removed the filter that disabled server utility scanning. Check for duplicate utility names.
- **Component refs.** Use what UI components expose: `element`, `focus()`, `blur()` and their scroll methods. Do not
  rely on `$el`, `$props` or the other instance properties: a ref to a Vapor component holds only what it exposes,
  so code using them breaks once the components switch to Vapor. A custom `scrollerComponent` (Table, Pivot) must
  expose `element` next to its scroll API.
- **Modal dialogs make the page inert.** A Dialog is a native modal `<dialog>`, so content appended to
  `document.body` cannot be clicked or focused while one is open. Append temporary nodes (a drag ghost, a popup of
  your own) to `getLayerHostEl()` instead. It returns the topmost open dialog, or the body.
- **Notifications are mounted by the UI layer**, next to the app and the error page, like the shared tooltip
  bubble. Remove your own `<Notifications />`, or it renders twice. Only an app created outside Nuxt renders
  `<TooltipHost />` and `<Notifications />` itself.

## Styling

### UnoCSS is replaced by Tailwind 4

The UI layer runs on Tailwind 4 (`@tailwindcss/vite`), not UnoCSS. The layer's `tailwind` module sets it up for the
app: it adds the Vite plugin, builds one stylesheet from Tailwind's theme, the UI theme and each layer's
`app/css/tailwind.css`, and finds classes in every source file of every layer. Tailwind and its Vite plugin come with
`@gentl/ui`; the app installs nothing for it.

Remove UnoCSS from the app:

- Uninstall `unocss`, `@unocss/nuxt` and `@unocss/eslint-plugin` (and any `@unocss/*` patch), delete `uno.config.ts`,
  and remove the `unocss` block, the `@unocss/nuxt` module and any `unocss:config` hook from `nuxt.config.ts`.
- Remove `unocss: true` from `@antfu/eslint-config` and the `unocss/*` rules.
- Delete the `// @unocss-include` comments. Tailwind reads every `.vue`, `.ts`, `.js`, `.html` and `.md` file of each
  layer (not `node_modules`), so a class only needs to be written whole somewhere: `h-4`, never `` `h-${size}` ``.

Move the theme:

- The app's theme additions go in `app/css/tailwind.css` of the app (or of any layer). The module imports it after the
  UI theme, so its tokens win: `@theme { --font-sans: Poppins; --color-brand: #0a7; }`, custom `@utility` and
  `@custom-variant` rules, and `@source inline('…')` for classes no source names (the old `safelist`).
- The brand and status colours (`primary`, `secondary`, `tertiary`, `darker`, `positive`, `negative`, `warning`,
  `info`), which an app used to override in a UnoCSS preset, are an option of the module:
  `uiTheme: { colors: { primary: '#0b5cad' } }` in `nuxt.config.ts`. A theme scope can still re-colour them through
  `--color-<name>-rgb`, and `useColors()` still reads them in hex.
- Breakpoints are gentl's (`xs` 360px, `xm` 480px, `sm` … `4xl`, `page`), in px.

Rewrite what Tailwind 4 does not have:

- **Attributify is gone.** Move every attributify attribute into `class`: `<div flex="~ col" p="x-2" truncate>` →
  `<div class="flex flex-col px-2 truncate">`. A leftover attribute is ignored silently, so search the templates.
- **Tailwind 4 spelling only.** `px-2` not `p-x-2`, `text-red-500` not `color-red-500`, `opacity-50` not `op-50`,
  `w-[8px]` not `w-8px`, `bg-(--x)` not `bg-$x`, `-translate-x-full` not `translate-x--100%`, `max-md:` not `lt-md:`,
  `rounded-sm` not `rounded-1`. A class passed in `ui` or `class` is merged with tailwind-merge, which only knows
  Tailwind 4 names.
- **No variant groups** (`hover:(bg-white text-black)`): write `hover:bg-white hover:text-black`.
- **No `--apply` or `theme()`.** Write plain CSS with the theme's variables (`color: var(--color-ink)`,
  `padding: calc(var(--spacing) * 2)`); Tailwind keeps a theme variable that a source names. `@apply` in a component's
  `<style>` needs `@reference` to a stylesheet with the theme, so plain CSS is simpler.
- **No `prose`** (UnoCSS's typography preset) **and no `font-rem-*`**: use `text-[0.75rem]`.
- `color-ca` is now `text-ca`. `bg-ca`, `border-ca`, `outline-ca`, `shadow-ca`, `bg-surface`, `bg-surface-muted`,
  `rounded-custom`, `shadow-consistent-*`, `focus-ring`, `hide-scrollbar` and the `dark:` / `light:` variants stay.
  The global `[disabled]` and `.disabled` colours stay too.
- Prefer the role tokens to the old names: `positive` / `positive-ink` for `positive`, `danger` / `danger-ink` for
  `negative`, and `ink`, `muted`, `subtle`, `faint` and `line` for the greys (`true-gray`, `text-ca`).
- An app whose templates still use the old shortcuts and palettes (`flex-center`, `fit`, `text-caption`, `color-ca`,
  `true-gray-*`, `dark-800`, `light-300`, `font-rem-*`, `bg-ui-surface`) sets `uiTheme: { legacy: true }` until they
  are rewritten.
- Tailwind 4's palette differs from v3 (for example, `blue-600` is `#155dfc`, not `#2563eb`); the bare palette names
  (`bg-red`) are gone, use a shade.

UI ships Lucide, Material Symbols, VSCode Icons and Emojione. Check your app for static classes from other
collections before removing `@iconify/json`. For example, keep `i-carbon:search` by installing
`@iconify-json/carbon` in the host, or switch it to `i-lucide:search`. The app's SVGs in
`client/assets/icons` still use `i-custom:<name>`.

- Write the complete class in client sources. For names supplied at runtime use `IconRenderer` or the
  `icon` prop on components such as `Btn`. See [Icons](./icons.md) for scanning rules and runtime fallback.
- To change an icon on hover, switch the class. Icon classes take no variants.
- Rename the icon's CSS variable from `--un-icon` to `--icon`.

Some classes in the components did nothing under UnoCSS and now apply as written, so these look different:

- An input's text takes its size's font size: `sm` inputs (the table search, filters, QueryBuilder fields) are 14px,
  not 16px.
- A disabled Stepper step is faded (`opacity: 0.5`).
- A left PageDrawer has its shadow in light mode too.

### `ui` is a map of class strings

Every component in the list below takes `ui` as a map of class strings over its `tv()` theme's slots. Their `*Class`
and `*Style` callbacks are gone, and so are their `*_DEFAULT_PROPS` constants (`TABLE_DEFAULT_PROPS`,
`INPUT_WRAPPER_DEFAULT_PROPS`, `DATE_PICKER_DEFAULT_PROPS`, …). Set component defaults in the app config's
`<component>.props.ui`, with the same map.

A class that conflicts with a default replaces it (tailwind-merge), so `defaults.all` is no longer needed:

```vue
<!-- Before -->
<Menu :ui="{ contentClass: ({ defaults }) => `${defaults.all} gap-2 !p-0` }" />

<!-- After -->
<Menu :ui="{ content: 'gap-2 p-0' }" />
```

Most keys only lose their suffix (`containerClass` becomes `base`, `contentClass` becomes `content`). The `*Style`
callbacks have no replacement in `ui`: use classes (arbitrary values such as `[--x:1px]` are fine), or `style` on the
component. A callback that returned its own string without `defaults` replaced every default, so write the overrides
it meant instead.

Components with a class map: Badge, Breadcrumbs, Btn, ButtonGroup, Checkbox, Chip, Collapse, CrudBtns, CrudEditBtn,
DatePicker, Dialog, DraggableContainer, Field, Form, Heading, InputLabel, InputWrapper, KeyboardShortcut, List,
Loader, Menu, MenuConfirmation, MenuProxy, MiniCard, Notifications, NotificationRow, NumberInputStep, PageTitle,
PageWrapper, Pivot, ProgressBar, QueryBuilder, Radio, ScrollArea, Section, Selector, Separator, Skeleton, Stepper,
Table, Tabs, Toggle, Tooltip, Tree, TreeDms, VirtualScroller and YearMonthSelector. ValueFormatter has no `ui` any
more: its parts have no default classes, so `class` and `style` on it do the job. Icon and Link have no `ui` either:
they draw nothing of their own beyond the classes you give them.

### ProgressBar box

`ProgressBar`'s root is now a wrapper that can hold a caption row and a value at the end; the bar's box is the
`track` part. Set the thickness with `size` (`xs` 4px, `sm` 8px, `md` 24px, `lg` 32px, the default) instead of a
height class on the component, and move box classes from `ui.base` to `ui.track`:

```vue
<!-- Before -->
<ProgressBar :progress class="h-6!" :ui="{ base: 'rounded-full' }" />

<!-- After -->
<ProgressBar :progress size="md" :ui="{ track: 'rounded-full' }" />
```

`progress`, `label` and `color` work as before. `min` and `max` set the scale (`aria-valuenow` is the real value),
`progress: null` or `indeterminate` shows an unknown duration, and `caption`, `labelPosition`, `buffer`, `striped`,
`segments` and `thresholds` are new.

A `label` formatter still receives `progress` as a number or `undefined` (never `null`), so a
`(progress?: number) => string` formatter keeps compiling. While the bar is indeterminate it receives `undefined`. A
second argument carries the resolved `value`, `percent`, `min`, `max` and `indeterminate`:

```vue
<ProgressBar
  :progress
  :label="(progress, { indeterminate, percent }) => indeterminate ? 'Preparing…' : `${percent}%`"
/>
```

### Button theme slots

`Btn` supports `base`, `icon`, `label`, `focusHelper`, `loading` (the overlay) and
`loader` (the spinner or dots). The same keys work on links and buttons. Use
`IBtnUi` from `$uiProps` to type a reusable map of class strings.

```vue
<Btn
  preset="SAVE"
  label="Save changes"
  :ui="{ base: 'rounded-full px-5', icon: 'size-5', label: 'font-semibold' }"
/>
```

Set shared defaults under `button.props.ui` in `app/ui-config.ts`. An instance
replaces the configured string for the same key and keeps the remaining keys.
Legacy `*Class` and `*Style` callbacks still work. When both APIs target one
part, the class string merges after the callback result. Inline styles follow
CSS precedence. A custom icon or label slot owns its own markup.

### Other slot renames

The renames that are more than a dropped suffix:

| Component          | Before                                                                                         | After                                                                                                                                         |
| ------------------ | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Menu               | `menuClass`, `overlayClass`                                                                    | `base`, `overlay` (new `arrow`, `close`)                                                                                                      |
| Dialog             | `backdropClass`, `wrapperClass`, `dialogClass`                                                 | `overlay`, `wrapper`, `base` (new `close`)                                                                                                    |
| MenuProxy          | Menu keys and Dialog keys                                                                      | one map with the Menu and Dialog slots (their names match)                                                                                    |
| MenuConfirmation   | `confirmBtnClass`, `confirmationTextClass`                                                     | `confirmBtn`, `confirmationText`, plus the Menu / Dialog slots                                                                                |
| Tooltip            | `containerClass`, `arrowClass`                                                                 | `base`, `arrow`                                                                                                                               |
| NotificationRow    | `containerClass`                                                                               | `base` (new `close`)                                                                                                                          |
| Table              | `ui.rowClass({ row })`, `ui.rowStyle({ row })`                                                 | top-level `rowClass(row)` / `rowStyle(row)` props                                                                                             |
| Table              | per-cell `ui.cellClass`, `ui.cellInnerClass`, `ui.headerCellClass`, `ui.*Style`                | `ui.cell`, `ui.cellInner`, `ui.headerCell` (strings), the column's `cellClass` / `cellStyle` / `headerClass` / `totalsCellClass`, or `style`  |
| Table              | header cell slot's `ui` `{ headerInnerCellClass, headerCellInnerStyle }`                       | `{ headerCellInner }`                                                                                                                         |
| Tree               | `ui.nodeClass({ node, index, defaults })`, `ui.nodeStyle`, `ui.nodePadding`                    | top-level `nodeClass({ node, index })`, `nodeStyle`, `nodePadding` props                                                                      |
| TreeDms            | `labelClass`, `labelStyle`                                                                     | `label`; the Tree's parts go through `treeProps.ui`                                                                                           |
| VirtualScroller    | `containerStyle`, `contentStyle`, `rowStyle`                                                   | the `style` attribute; `ui.content`, `ui.row`                                                                                                 |
| Pivot              | `containerStyle`                                                                               | the `style` attribute                                                                                                                         |
| Form               | `submitWrapperClass` `defaults.fullWidth`, `submitClass` `defaults.fullWidth`, `defaults.base` | `{ submitWrapper: 'ml-0 grow' }`, `{ submit: 'w-auto grow' }`, `{ submit: 'w-auto' }`                                                         |
| Form               | `errorsSectionProps.ui` callbacks                                                              | Section's map (default `{ base: 'order-first gap-y-2' }`)                                                                                     |
| Section            | `titleStyle`, `subtitleStyle`                                                                  | gone; the `#title` / `#subtitle` slots get `titleClass` / `subtitleClass` strings                                                             |
| CrudEditBtn        | `wrapperClass`, `btnClass`                                                                     | `base`, `btn` (new `icon`)                                                                                                                    |
| ButtonGroup        | button callbacks, `activeStyle`                                                                | `ui.button`, `ui.active`                                                                                                                      |
| Tabs               | `btnClass` in the label slot                                                                   | `ui.trigger`                                                                                                                                  |
| Badge              | `defaults.inline`, `defaults.topRight`                                                         | the `inline` and `color` props                                                                                                                |
| InputWrapper       | `ui.borderRadius`, `ui.borderColor`, `inputStyle` slot prop                                    | the CSS variables `--input-border`, `--input-border-hover`, `--input-border-focus`, `--input-radius` (set by a class in `ui.base` or a style) |
| InputWrapper       | `ui.focusInputOnLabelClick`, `ui.labelInlineWidth`                                             | the props `focusInputOnLabelClick`, `labelInlineWidth`                                                                                        |
| Field              | `ui.appendClass`, `ui.appendStyle`                                                             | gone                                                                                                                                          |
| Collapse           | `contentStyle`, `contentInnerStyle`, the prepend slot's `labelStyle`                           | the class map                                                                                                                                 |
| YearMonthSelector  | `pickerIconClass`, `pickerIconStyle`                                                           | `ui.pickerIcon`                                                                                                                               |
| KeyboardShortcut   | `containerClass`, `wrapperClass`, `iconClass`                                                  | `base`, `key`, `separator`, `icon`                                                                                                            |
| QueryBuilder       | `QUERY_BUILDER_LEVEL_COLORS`                                                                   | the `--color-qb-level-0` … `--color-qb-level-4` tokens (5 colours, cycled)                                                                    |
| ValueFormatter     | `ui.containerClass`, `ui.containerStyle`                                                       | `class` and `style` on the component                                                                                                          |
| DraggableContainer | (none)                                                                                         | new `ui` with `base` (the container) and `item` (each item)                                                                                   |

### State classes became data attributes

In the themed components, every part carries `data-slot`, and its state is a `data-*` or ARIA attribute. Their
`is-*`, `has-*` and `variant--*` state classes are gone. Use the attributes in CSS and tests (`data-[state=open]:…` in a class). A
handful of functional hook classes stay, listed per family below.

Boolean attributes may render as `"true"`: select their presence (`[data-selected]`), not an empty value.

| Family                  | Before                                                                                                                                                                                               | After                                                                                                                                                                                                            |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Menu, Dialog            | `.menu[data-open="true"]`                                                                                                                                                                            | `.menu[data-state="open"]`                                                                                                                                                                                       |
| Menu, Dialog            | `.menu-header`, `.dialog__header`, `.dialog__header-title`                                                                                                                                           | `[data-slot="header"]`, `[data-slot="title"]`                                                                                                                                                                    |
| Menu, Dialog            | `.menu__content`, `.dialog__content`                                                                                                                                                                 | `[data-slot="content"]`                                                                                                                                                                                          |
| Menu, Dialog            | `.menu-overlay.is-active`, `.backdrop.is-active`                                                                                                                                                     | `.floating-overlay[data-state="open"]`                                                                                                                                                                           |
| Dialog                  | `.dialog.is-modeless`                                                                                                                                                                                | `.dialog-layer[data-modeless]`                                                                                                                                                                                   |
| Tooltip                 | `.tooltip__content-title`; `has-tooltip`, `tooltip-hovered` on the trigger                                                                                                                           | `[role="tooltip"] [data-slot="title"]`; `aria-describedby` on the trigger                                                                                                                                        |
| Notifications           | `.notifications`, `.notification-row`                                                                                                                                                                | `[data-slot="notifications"]`, `[data-slot="notification"]` (with `data-type`)                                                                                                                                   |
| Table root              | `separator--*`, `.is-bordered`, `.can-scroll-left/right`                                                                                                                                             | `[data-separator]`, `[data-bordered]`, `[data-scroll-left]` / `[data-scroll-right]`                                                                                                                              |
| Table row               | `.is-row` / `.is-card`, `.is-selected`, `.is-selectable`, `.is-clickable`, `.is-editable`, `.is-even`, `.has-row-link`, `.is-card-editing`                                                           | `[data-view="row"]` / `[data-view="card"]`, `[data-selected]`, `[data-selectable]`, `[data-clickable]`, `[data-editable]`, `[data-even]`, `[data-row-link]`, `[data-card-editing]`                               |
| Table cell              | `.is-numeric`, `.is-editable`, `.is-editing`, `.is-cell-selected`, `.is-frozen`, `.is-frozen-edge`; header `.is-helper-col`, `.is-last`; totals `.is-label`                                          | `[data-numeric]`, `[data-editable]`, `[data-editing]`, `[data-cell-selected]`, `[data-frozen]`, `[data-frozen-edge]`; `[data-helper]`, `[data-last]`; `[data-label]`                                             |
| Table toolbar           | filter button `.is-filtered`, `.is-sorted`, `.is-open`; sort option and freeze `.is-active`; current page `.is-active`; QueryBuilder button `.is-active`; `.has-pagination`                          | `[data-filtered]`, `[data-sorted]`, `[data-open]`; `[aria-pressed="true"]`; `[aria-current="page"]`; `[data-active]`; gone                                                                                       |
| Tree node               | `.is-focused`, `.is-hovered`, `.is-selected`, `.is-open` / `.is-collapsed`, `.is-searched`, `.is-selectable`, `.is-multi` / `.uses-checkbox`; `.is-root`, `.is-padded`, `.is-collapsible`            | `[data-focused]`, `[data-hovered]`, `[aria-selected="true"]`, `[aria-expanded]` and `[data-state]`, `[data-searched]`, `[data-selectable]`, `[data-multi]`; `[data-level="0"]`, `[aria-expanded]`                |
| Tree node parts         | `.tree-node__content`, `__content-label`, `__content-path`, `__connector`; `hide-scrollbar` while dragging                                                                                           | `[data-slot="node-content"]`, `"label"`, `"path"`, `"connector"`; `[data-dragging]` on the content                                                                                                               |
| VirtualScroller         | `.is-virtual`, `.is-sticky-active`, `.is-stuck`                                                                                                                                                      | `[data-virtual]`, `[data-sticky-active]`, `[data-stuck]`                                                                                                                                                         |
| QueryBuilder            | And / Or `.is-active`, `.qb-group-negation.is-negated`                                                                                                                                               | `[aria-pressed="true"]`                                                                                                                                                                                          |
| QueryBuilder            | inline `.condition-btn.is-root` / `.is-negated` / `.is-first-child`; `.is-hovered`, `.is-dragged`, `.is-last-child`, `.is-base`; `.no-drag` / `.no-dragover`; `.is-collapsed` / `.is-smaller-screen` | `[data-root]` / `[data-negated]` / `[data-first]`; `[data-hovered]`, `[data-dragged]`, `[data-last]`, `[data-root]`; `[data-no-drag]` / `[data-no-dragover]`; `[data-compact]`                                   |
| QueryBuilder            | drag `.is-ghost`, `.drop-indicator__icon`, `.qb-group-controls`                                                                                                                                      | `[data-drag-preview]`, `[data-slot="drop-indicator-icon"]`, `[data-slot="controls"]`                                                                                                                             |
| Form                    | `.form`, `.form__content`, `.form__controls`, `.is-controls-on-top`, `.form__controls-submit-wrapper`, `.is-label-forced-visible`                                                                    | `[data-slot="form"]` (with `data-editing`, `data-label-forced-visible`), `[data-slot="content"]`, `[data-slot="controls"]` (`data-position`), `[data-slot="submit-wrapper"]`; errors `[data-slot="form-errors"]` |
| Crud                    | `.crud-btns` / `.has-labels`, `.crud-edit-btn__wrapper`, `.crud-edit-btn`                                                                                                                            | `[data-slot="crud-btns"]` / `[data-labels]`, `[data-slot="edit-wrapper"]`, gone                                                                                                                                  |
| Section                 | `.section`, `.is-dense`, `.section__title`, `.section__subtitle`, `.section__content`                                                                                                                | `[data-slot="section"]`, `[data-dense]`, `[data-slot="heading"]` (a `titleElement` gets `"title"`), `[data-slot="subtitle"]`, `[data-slot="content"]`                                                            |
| Pivot                   | `.is-subtotal`, `.is-grand-total`, `.is-total`, `.is-empty-row`; `.is-odd`, `.is-hovered`, `.is-clickable`, `.is-collapsible`; loading `.is-initial`; filter `.is-filtered`                          | `data-kind` (`item`, `subtotal`, `grandTotal`, `emptyRow`, …); `data-odd`, `data-hovered`, `data-clickable`, `data-collapsible`; `data-initial`; `data-filtered`                                                 |
| DatePicker              | `.dp-day` `is-*` classes                                                                                                                                                                             | `[data-slot="day"]` with `data-today`, `data-weekend`, `data-holiday`, `data-outside`, `data-selected`, `data-disabled`, `data-focused`, `data-date`                                                             |
| YearMonthSelector       | `.is-readonly`, `.is-disabled`                                                                                                                                                                       | `data-readonly`, `data-disabled` on the InputWrapper                                                                                                                                                             |
| Inputs                  | `.control`, `.input-wrapper__focusable`                                                                                                                                                              | `[data-slot="control"]`, `[data-focusable]`                                                                                                                                                                      |
| Inputs                  | `.is-*` on the wrapper and label                                                                                                                                                                     | `data-invalid`, `data-filled`, `data-readonly`, `data-disabled`, `data-required`, `data-modified`, `data-layout`, `data-size`; label `data-floating`, `data-required`                                            |
| InputWrapper            | `input-wrapper__regular`, `__inside`, `__inline` and their part classes (`__regular-append`, `__inline-input`, …)                                                                                    | `data-layout` on the root, and the parts `[data-slot="body"]`, `"label-container"`, `"border"`, `"prepend"`, `"field"`, `"loading"`, `"append"`, `"below"`                                                       |
| Toggle, Radio, Checkbox | `is-*` classes                                                                                                                                                                                       | `data-state` (`checked`, `unchecked`, `indeterminate`), `data-disabled`, `data-readonly`                                                                                                                         |
| Collapse                | `.collapse`; transition `is-*`                                                                                                                                                                       | gone (Tailwind 4 reads it as `visibility: collapse`); `data-state`, `data-transitioning`, `data-auto-height`                                                                                                     |
| Tabs                    | tab `.is-active`                                                                                                                                                                                     | `data-state="active"` / `"inactive"`                                                                                                                                                                             |
| Stepper                 | `is-*` / `stepper--*`                                                                                                                                                                                | `data-state` (`active`, `completed`, `error`, `upcoming`), `data-disabled`, root `data-layout`                                                                                                                   |
| PageWrapper             | `is-*`, `move-content`                                                                                                                                                                               | `data-scrollable`, `data-padded`, `data-mounted`, `data-mobile`, `data-move-content`                                                                                                                             |
| Chip, MiniCard          | `.chip`, `.value-container-card`, `is-*`                                                                                                                                                             | `data-slot`, `data-state`                                                                                                                                                                                        |
| Breadcrumbs             | `is-last`                                                                                                                                                                                            | `aria-current="page"` on the current crumb                                                                                                                                                                       |
| ScrollArea              | `.scroll-area`                                                                                                                                                                                       | `[data-slot="scroll-area"]`                                                                                                                                                                                      |
| DraggableContainer      | `.draggable-container` with `.is-vertical` / `.is-horizontal`, `.no-drop`; item `.is-dragged`                                                                                                        | `[data-slot="draggable-container"]` with `data-orientation`, `[data-no-drop]`; item `[data-slot="draggable-item"]` with `[data-dragged]`                                                                         |

The functional hook classes that stay: `.menu`, `.dialog`, `.dialog__wrapper`, `.dialog-layer`, `.floating-element`,
`.floating-overlay`; the Table's `.tr`, `.td`, `.th`, `.table-header`, `.table-content`, `.row-actions`, `.row-link`,
`.filter-btn` and the rest of its structural classes, with `data-field`, `data-key` and `data-column`; `.tree`,
`.tree__content`, `.tree-node`, `.virtual-scroll*`; the QueryBuilder's `.query-builder`, `.qb-*` classes and
`data-path`; the Pivot's `.pivot*` classes; `.collapse__header`, `.collapse__content`; `.page-wrapper`,
`.page-wrapper__content`; `.date-picker`, `.date-picker-controls`; and `wrapper__body`, `input-wrapper-border`,
`input-wrapper__input`, `input-wrapper__prepend`.

## Popups and overlays

### Popups open from their `#trigger` slot

A Dialog, Menu, MenuProxy, MenuConfirmation or Tooltip no longer uses its parent element as its trigger or reference. It
gets its trigger from the `#trigger` slot. Bind the slot's `props` on the trigger element: they carry the trigger
attribute and its ARIA state.

```vue
<!-- Before -->
<Btn label="Actions">
  <MenuProxy>
    <ActionList />
  </MenuProxy>
</Btn>

<!-- After -->
<MenuProxy>
  <template #trigger="{ props }">
    <Btn label="Actions" v-bind="props" />
  </template>

  <ActionList />
</MenuProxy>
```

The codemod does most of the rewrite. Without `--write` it prints a diff:

```bash
bun packages/UI/scripts/codemods/popup-trigger.ts --write --report popup-trigger-report.txt app
```

It skips what it cannot rewrite safely and writes each case to the report: an object `v-bind`, a `v-if` / `v-show`
/ `v-for` on the popup or its parent, a parent that is the template root, a `<template>`, a `<slot>` or a popup, or
a parent with more than two popups. Fix those with a `#trigger` slot on a smaller element, or with `target` /
`referenceTarget`. Then run the guard, which fails while a popup is still inside its would-be trigger:

```bash
bun packages/UI/scripts/guards/popup-trigger.ts app
```

### Dialog no longer takes `manual`

Dialog never listens to its parent. A click that sets the selected record and opens a controlled dialog can bubble
normally. Remove `manual` from Dialog only. Keep it on Menu and MenuProxy where you need it.

```vue
<!-- Before -->
<Dialog v-model="open" manual title="Profile" />
<Btn label="Edit"><Dialog title="Edit"><Editor /></Dialog></Btn>

<!-- After -->
<Dialog v-model="open" title="Profile" />
<Dialog title="Edit">
  <template #trigger="{ props }">
    <Btn label="Edit" v-bind="props" />
  </template>
  <Editor />
</Dialog>
```

Run the [popup codemod](#popups-open-from-their-trigger-slot) first without `--write`, inspect the report, then
apply and rerun it. It removes bare `manual` and `:manual="true"` on controlled dialogs and moves simple parent
buttons into the slot. Review object spreads, dynamic props, template refs, conditions and buttons with existing
handlers. If a click selects data, keep the handler and drive `v-model`. If it only opens the dialog, bind the slot
props to the button. Remove a previously passive `target` when dropping `manual` unless it should toggle the dialog.
Check config defaults and render functions separately. The guard checks direct template uses and trusts object spreads.

An explicit `target` still supports click and contextmenu. A dialog driven by exposed methods or a model needs
no trigger. See [Dialog](./popups.md#dialog) for programmatic use and [Triggers](./popups.md#triggers) for
sharing a button with a tooltip.

### Overlays share one layer stack

- **Menu and Dialog elements no longer carry a `hide()` function.** `$hide()` finds the open overlays in the layer
  stack. Code that found a `.floating-element` and called its `hide()` uses `$hide({ target: el })` or the
  component's exposed `hide()`.
- **`useDialogLayout`** accepts an optional third argument `() => hostEl` to scope explicit target lookups only.
- **`useDialog()`** returns a list of dialogs that you render with `<DialogHost :dialogs />` under the calling
  component. `elRef` is the dialog's target, not where it renders.
- **Escape and outside presses** go to the topmost layer first, so a press outside a menu opened over a drawer closes
  only the menu. Drawers close on `pointerdown` outside, and Escape also closes an absolute Drawer and an overlay
  PageDrawer.

### Positioning

Menu, Tooltip and Selector are placed by ui-sdk's `position()` instead of `@floating-ui/vue`.

- `placement`, `offset` and `fallbackPlacements` keep their shapes.
- The `boundary` prop is gone. The popup stays inside the viewport.
- `useFloatingUIUtils` no longer exports `cover`, `fitWidth`, `matchWidth` or `matchHeightMiddleware`. The panel
  gets `--anchor-width`, `--available-height` and the other size variables from `position()`.

## Dates: native Temporal

`@gentl/utilities` and `@gentl/ui` use native `Temporal`. `dayjs`, `$date`, `$duration`, `DateValue` and
`DurationValue` are removed.

- **Component values.** `DatePicker` and `DateInput` without `format` emit `Temporal.PlainDate`, and the
  `disabledDays` / `allowedDays` callbacks receive one. `DateTimeFullInput` and `parseValue` (date types without
  `dateFormat`) give `Temporal.ZonedDateTime`. A `Period` is `{ periodStart, periodEnd }` of `PlainDate`, and
  `day.dateObj` is a `PlainDate`. `MonthSelector` and `YearSelector` still emit epoch milliseconds.
- **Helpers.** `today()`, `now()`, `toPlainDate()`, `toZonedDateTime()`, `toInstant()`, `startOf()`, `endOf()`,
  `formatDatePattern()` and the rest are auto-imported. `toPlainDate(undefined)` returns `undefined`, not now.
- **Arithmetic.** Months are 1-based, `dayOfWeek` runs from 1 (Monday) to 7, and `valueOf()` throws, so `a < b` and
  `a - b` throw too. Compare with `compare()` / `.equals()`.
- **Setup.** Call `Temporal` inside functions, not at module top level (the polyfill plugin may not have run), and add
  `esnext.temporal` to `tsconfig`.
- **Validators.** An empty date (`''`, `null`, `undefined`, `0`) of a field that is not required is valid.
- **Codemod.** `node packages/Utilities/scripts/dayjs-to-temporal.mjs <dir>` prints what it would change and what you
  must review; `--write` applies the safe rewrites.

### Serialized dates

No codemod can fix data. A `PlainDate` model serializes as `"2026-12-09"` (it was a local-midnight instant), and a
`ZonedDateTime` as `"2026-12-09T14:30:00+01:00[Europe/Prague]"`. `new Date()`, Prisma, Postgres and most backends
reject the `[Zone]` suffix: send `.toInstant().toString()` or `.epochMilliseconds`. Saved layouts and filters still
load.

The [Temporal reference](../../../Utilities/docs/date-migration.md) has the full dayjs table, the format tokens and
the cases where Temporal and dayjs give different results.

## Utilities

### lodash

lodash is gone, and so is the module that auto-imported all of it. These names stay auto-imported, as native
versions with lodash's behaviour: `get`, `set`, `has`, `toPath`, `pick`, `omit`, `isNil`, `isEmpty`,
`isPlainObject`, `isEqual`, `merge`, and `mergeDeepWith` (in place of `mergeWith`).

Replace every other name, or add `lodash-es` to the app and import it:

| lodash                           | Replacement                                  |
| -------------------------------- | -------------------------------------------- |
| `cloneDeep`                      | `klona` (`klona/full` keeps class instances) |
| `uniq`                           | `[...new Set(items)]`                        |
| `padStart`, `trim`, `capitalize` | string methods                               |
| `clamp`                          | `Math.min(Math.max(value, min), max)`        |
| `debounce`, `throttle`           | VueUse `useDebounceFn`, `useThrottleFn`      |
| `noop`                           | `() => {}`                                   |

Code bundled without auto-imports (a worker) imports the helpers from `#layers/utilities/shared/utils/object-path`
and `#layers/utilities/shared/utils/merge`.

### Other Utilities changes

- **`useRefReset`**: `emitName` is deprecated and works only in a VDOM component. Pass
  `onSyncToOrigin: value => emit('update:modelValue', value)` instead.
- **`useFiles()`** without a `name` no longer keys its files by the calling component's name: each call gets its
  own key. Pass the same `name` where two places shared files that way.
- **`useOverflow`**, `getScrollbarWidth` and `IOverflowOptions` come from Utilities only (the UI re-export is gone).
  `onOverflow` takes a DOM element, ref or getter, not a component.
- **Direct callers of internal helpers** pass explicit callbacks: `useScrollerScroll(onScrolled)`,
  `useQueryBuilderColumnFilters(props, emit)`, and `useListKeyboard` needs `onSubmit`. Component events are unchanged.
- **`initRef` with an explicit `instance`** still works through a legacy adapter, which will be removed. Move such
  models to setup-owned refs.
- **Removed dependencies.** The layers no longer bring `dayjs`, `lodash-es`, `@floating-ui/vue`,
  `@tanstack/vue-virtual`, `xlsx`, `sortablejs`, `dragdoll`, `eventti`, `tikki`, `mezr`, `uuid`, `invert-color` or
  `focus-trap`. Add any your app imports itself to its own `package.json`.

## Components

### Table

- **`storageKey`.** The Table no longer derives a storage key from its parent component's name. Without
  `storage-key` (or with `null`) its state is local. To keep loading a table's saved settings, pass the old key: the
  parent component's `name` (or `__name`). Nothing is deleted from `localStorage`.
- **`loadMetaData` is removed.** The first `loadData.fnc` call gets `{ signal, initial: true }`, and its answer may
  carry the columns, layouts and default layout under `loadData.columnsKey`, `layoutsKey` and `defaultLayoutKey`
  (defaults `columns`, `layouts`, `defaultLayout`). When they change the query, or the answer has no rows, the table
  calls `fnc` once more with `initial: false`. `loadMetaData.onFetch` / `onError` are `loadData.onFetch` / `onError`,
  `state.metaRaw` and `_preventFetchData` are gone, and the store's `fetchAndSetMetaData()` is `applyMetaData(res?)`.
- **Typed rows.** `Table` is generic over its row type, taken from `rows`. The cell slots (`#<field>`, also with a
  dynamic name), `row`, `row-inside`, `row-actions`, `row-detail`, `row-detail-loading` and `row-detail-error` give
  `row` that type instead of `IItem`, and so do `to`, `rowClass`, `rowStyle`, `rowDetailConfig`,
  `selectionConfig.disabled` / `onSelect` and the `click:row` event. Remove the casts added for the old `IItem` row.
  A callback that declares its own row type must match the rows (`to: (row: ITask) => ...` with `ITask[]` rows). A
  table that only uses `loadData` has no rows to infer from: give the row type with a `<!-- @vue-generic {ITask} -->`
  comment on the line above `<Table>`. Without it, slots keep the loose `IItem` row and `to`, `selectionConfig` and
  `click:row` keep `any`. `columns` is not tied to the row type: column
  fields are often dotted paths or computed, and tables that only load data have no row type to check them against.
  The slot prop types are exported from `Table/types/table-slots.type.ts`. `ITableProps` takes the row type first:
  `ITableProps<TRow, K>` (was `ITableProps<K>`).
- **Table roles.** The header, rows and totals sit in a new `.table-grid` element (`data-slot="grid"`) with
  `role="table"` or `role="grid"`. CSS and tests that took them as direct children of the Table root select through
  `.table-grid`. A custom `empty` slot renders inside the table: give it `role="row"` and a cell.
- **Column selection drawer.** The column selection opens in a right-side drawer, not a dialog. Pass drawer props
  (`width`, `closeOnClickOutside`, `ui`, …) in `columnSelectionDrawerProps`. `columnSelectionDialogProps` is
  deprecated: its `title`, `persistent`, `noTransition`, `ignoreClickOutside` and `beforeHideFnc` still apply, the
  other dialog props are ignored. Tests find it with `[data-slot="column-selection-drawer"]` instead of
  `dialog[open]`.
- **Export.** XLSX goes through `write-excel-file`, loaded on export. `buildPivotCurrentViewSheet` returns
  `{ rows, merges }` instead of a SheetJS sheet, and CSV dates are ISO strings.
- **Already on 2.3** (see the [CHANGELOG](../../CHANGELOG.md)): `semiFrozen` and `TableCell.vue` are removed,
  `freeze(columns)` takes one argument, rows render the cell slots from the Table's own slots, `CrudBtns` and
  `MainBar` emit `archive`, the exports return promises, and a `]` inside a filter value is written doubled (`]]`)
  in the `filters` / `qb` strings, so backends that parse them read `]]` as a literal `]`.

### Inputs

- **One InputWrapper markup.** The layout classes are gone; see the [selector table](#state-classes-became-data-attributes).
- **DOM order.** With the label inside, the prepend comes before the input in the DOM and the tab order, as in the
  other layouts. An inline field without a label no longer keeps an empty label column.
- **Errors render as text**, not HTML.
- **DatePicker `multi`.** Every click, Enter or Space toggles a day. A plain click no longer replaces the selection,
  and Ctrl and Shift do nothing special. `DatePickerDay` and its prop types are gone.
- **RangeInput** is a styled slider (ui-sdk's slider), not a bare `<input type="range">`:
  - The root is a `<div data-slot="range-input">` (`role="group"`). `class` and `style` go to it; `id`, `aria-*`,
    `data-*` and listeners go to the first thumb's `<input type="range">`, so `<label for>` and
    `getByRole('slider')` still find it. Style it through `ui` (`track`, `indicator`, `thumb`, …) or
    `[data-slot="range-input"][data-disabled]`, not `input:disabled` or `accent-color`.
  - An array `v-model` (`[20, 80]`) makes an interval with one thumb per value; name the thumbs with `thumbLabels`.
  - `null` or `undefined` shows the thumb at the midpoint, and a value off the step grid is snapped to it. Only a
    user's move emits `update:modelValue`. The new `commit` event fires once a drag or a key press ends.
  - `step="any"` and `list` (a datalist) are not supported. Use a small `step` and `marks` instead.
  - New props: `label`, `showValue`, `bubble`, `marks`, `markLabels`, `format`, `orientation`, `size`, `readonly`,
    `largeStep`, `minStepsBetweenThumbs`, `name`, `form`, `required` and `ui`. Defaults are in the app config
    (`rangeInput`).

### Other components

- **DraggableContainer.** `useDragAndDrop(options, containerEl)` attaches to the container itself and no longer
  returns `handleMouseDown` / `handleTouchStart`. `onDragStart` runs when the drag starts (not on every press) and
  gets the press's `PointerEvent`. On touch, a drag starts after a 250 ms hold, so a swipe still scrolls.
- **List, Tree and QueryBuilder rows** start dragging after 3 px, and the drag copy is `[data-drag-preview]` in the
  top layer. Drags listen on the document, not the window.
- **Tabs look.** The default strip is an underline: muted labels on a 1px `line` hairline, the active tab in `ink`
  with a 2px `primary-ink` bar, and a 16px gap above the panel. The amber `selected` fill on the active tab is gone.
  New `variant` (`underline`, `segmented`, `pills`) and `size` (`md`, 36px, or `sm`, 32px) props. To get close to
  the old fill, use `variant="pills"`. The root carries `data-variant`. Each panel wrapper (`[data-slot="tab"]`) is
  a new `ui.tab` slot with a focus ring, and `ui.panel` lost `rounded-b-custom`. The tabs render as Btn with
  `noUppercase`, `noDim`, no ripple, `disableStyle: 'flat'` and the theme's `trigger` merged into Btn's
  `ui.containerClass`. These come in the `btnProps` of a `#<name>-label` slot, so bind `btnProps` to keep the look.
  `btnClass` is still passed for elements that are not a Btn. A tab's own `btnProps` callback still overrides these
  defaults.
- **KeyboardShortcut** takes a `shortcut` prop (`"mod+shift+k"`) and renders `<kbd data-slot="key">` elements.
- **Collapse.** The closed panel stays in the DOM as `hidden="until-found"` (find in page opens it and emits
  `reveal`), and `noHeightCalculation` now behaves as `noTransition`.
- **Action buttons are `sm`.** The buttons that submit, cancel or confirm (Form's submit / cancel / edit, CrudBtns,
  CrudEditBtn, CrudBtnCancel, MenuConfirmation's confirm, Confirmation's close) default to `size: 'sm'` (32px, was
  `xm`, 28px), the size of the Table toolbar. To keep the old size, set `size: 'xm'` in `submitBtnProps`,
  `cancelBtnProps`, `editBtnProps`, `btnProps` or `confirmBtnProps`, on the component or in the app config.
- **Pivot configuration** has no undo toast any more (Reset and Cancel discard the draft) and shows the draft badge
  only while there are unsaved changes.
- **VerticalScrollPicker** is a listbox with `aria-activedescendant`, keyboard and scroll snap instead of a custom
  drag.
- **ScrollArea** no longer uses perfect-scrollbar. The content scrolls natively in a viewport
  (`[data-slot="scroll-area-viewport"]`), with thin overlay scrollbars. The `options` and `immediate` props are gone:
  - Use `orientation` (`vertical`, `horizontal` or `both`, default `both`) in place of `suppressScrollX` /
    `suppressScrollY`. A wheel at the end of the area passes to the page, as `wheelPropagation: true` did.
  - New `type` (`hover`, `scroll`, `auto`, `always`, default `hover`) and `scrollHideDelay` props say when the
    scrollbars show, and `stickToEnd` keeps the end in view as content grows (chat, logs).
  - The `ui` slots are `base`, `viewport`, `content`, `scrollbar`, `thumb` and `corner`. Put layout classes for the
    children (grid, flex, gap, padding) in `ui.content`, not on the component, because the children render there.
  - The exposed `element` is the viewport, so read `scrollTop` from it. `update()`, `scrollToBottom()`,
    `scrollToStart()` and `scrollToEnd()` stay.
  - The `.ps`, `.ps--active-x/y` and `.ps__*` classes are gone. The root has `data-overflow-x` / `data-overflow-y`,
    `data-at-start` / `data-at-end` and `data-sticking` instead. Remove `perfect-scrollbar` from your dependencies if
    only ScrollArea used it.
- **VirtualScrollerVertical.** `virtualizerOptions` has its own type (`overscan`, `scrollMargin`,
  `getScrollElement`), not TanStack's.
- **Internal helpers removed:** `tableGetStorageKey`, `loadXlsx`, `useDragRelease`, `useMenuMiddleware`,
  `addActiveStickyIndex`, `resolvePivotFilteredData`, and the DatePicker's `DatePickerDay` with its prop types.

## List labels and search

The default row renders labels as plain text. If labels previously contained
HTML, move the markup into the `#item` slot and interpolate the data there.
Set `searchConfig.highlight` to mark matches in default rows. Customize the
highlight through `ui.match`. Custom rows control their own highlighting.

Built-in search, sorting and grouping run synchronously. The deprecated
`useWorker` prop has no effect. Use `searchConfig.fnc` for asynchronous search.
Fuse match keys preserve dots, so `address.city` and `addresscity` identify
different fields.
