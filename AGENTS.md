# UI layer agent rules

The layer runs on Tailwind 4 (`@tailwindcss/vite`, set up by `modules/tailwind`). UnoCSS and attributify are gone
since the 2.3-vapor switch. Breaking changes are fine in the Vapor release.

Components compile as VDOM for now (no `vapor` marker on `<script setup>`), but every component, composable and
helper must stay usable by Vapor: follow the app's `.agents/skills/code-standards/vapor.md`. Use template refs and
attribute bindings, not renderer-specific directives or instance internals.

## Component pattern (reference: `app/components/Checkbox`)

Every component a family pass touches ends up like Checkbox:

1. **No attributify.** Tailwind 4 has none: every class goes in `class`. `bun run guard:attributify` lists attributes
   that still spell a class (`--strict` fails).
2. **Tailwind 4 spelling only.** `px-2` not `p-x-2`, `text-red-500` not `color-red-500`, `opacity-50` not `op-50`,
   `w-[8px]` not `w-8px`, `size-5` for equal sides, `bg-(--x)` for a variable, one class per variant instead of a
   variant group (`hover:(a b)`), no `--apply` or `theme()`. `bun run guard:spelling` lists UnoCSS spellings Tailwind 4
   builds nothing for (`--strict` fails; pass a glob to check one family:
   `bun run guard:spelling 'app/components/Checkbox/**'`).
   Tailwind finds classes in source text: write each class whole (`h-4`, not `` `h-${size}` ``).
3. **Colours by role.** Paint each role with its token from `app/css/tailwind.css`, following
   `docs/ui-colour-roles.md`: `primary-ink` for anything drawn on the surface (checked controls included), `primary`
   only as a fill under `on-primary` text, `focus-ring` / `focus-ring-inset` for focus, `ink` / `muted` / `subtle` /
   `faint` / `line` for greys, `danger` for errors. No raw palette classes (`neutral-*`, `sky-*`, hex) and none of the
   legacy names (`bg-ca`, `color-ca`, `border-ca`, `true-gray`, `negative`, `flex-center`, `fit`, `disabled`).
   `app/css/legacy.css` keeps the old names for apps that are still migrating (`uiTheme: { legacy: true }`); the
   layer never uses them.
4. **One `tv()` theme per component**, in `<component>.theme.ts` next to it, made with `tv` from `app/theme/tv.ts`
   (tailwind-variants lite + tailwind-merge, as in gentl-solid):
   - `slots` name the parts (`base` is the root); `variants` carry size, colour and state; `compoundVariants` the
     combinations; `defaultVariants` the defaults.
   - Export the theme (`checkboxTheme`) and a typed `ui` map of its slots
     (`type ICheckboxUi = Partial<Record<keyof typeof checkboxTheme.slots, string>>`).
   - Shared presets live in `app/theme` (`control.ts`: the choice controls' `--control` colours).
5. **The `ui` prop is that map of class strings**, not the old `*Class` / `*Style` callbacks with `defaults`. The
   component merges each part as `theme.<slot>({ class: ui.<slot> })`, so a class that conflicts with a default replaces
   it (`:ui="{ box: 'rounded-full' }"` drops `rounded`). The app config's `<component>.props.ui` is the same map, merged
   part by part under the prop (`getComponentMergedProps`). Remove the old `constants/*-default-props.constant.ts`.
   `class` on the component still adds to the root through Vue's fallthrough; to replace a root default, use `ui.base`.
6. **`data-slot` and `data-state` instead of `is-*` classes.** Each part carries `data-slot="<slot>"` (the root
   `data-slot="<component>"`); state goes in `data-state` (`checked` / `unchecked` / `indeterminate`, `open` /
   `closed`, …) and boolean attributes such as `data-disabled`, `data-readonly`. Styles inside the component come from
   the theme's variants; selectors elsewhere (another component's scoped CSS, tests) use the attributes:
   `[data-slot="checkbox"][data-state="checked"]`.
7. **Tests follow the attributes**: locate by role or `data-slot`, assert `data-state` / `aria-*`, not classes.

## Popups get their trigger through `#trigger`

Dialog, Menu, MenuProxy, MenuConfirmation and Tooltip never use their parent element as the trigger. Render the trigger in the
`#trigger` slot and bind its `props` (`<template #trigger="{ props }"><Btn v-bind="props" /></template>`); merge two
sets for a menu and a tooltip on one element (`v-bind="{ ...menuProps, ...tooltipProps }"`). When the trigger can't be
in the slot, pass `target` (an element ref). For Dialog use `<Dialog v-model="open" title="Details" />` directly
or `useDialog()` with `<DialogHost :dialogs />`. Dialog has no `manual` prop. Menu and MenuProxy still support
`referenceTarget`, `manual` and `virtualConfig`. Name the slot
variable `triggerProps` in a component whose script has `props`, so it doesn't shadow them.
`bun packages/UI/scripts/guards/popup-trigger.ts [paths]` fails on a popup inside its would-be trigger;
`bun packages/UI/scripts/codemods/popup-trigger.ts [--write] <paths>` rewrites them. Consumer guide:
`docs/en-US/popups.md`.

## Themes and scopes

- `app/css/tailwind.css` holds the layer's Tailwind theme: gentl-solid's role tokens as `light-dark()` pairs
  (`@theme static`), the breakpoints, the custom utilities (`focus-ring`, `text-ca`, `shadow-consistent-*`, …) and the
  `dark:` / `light:` variants. `color-scheme` follows the `.dark` class the app sets on `<html>` (`app/css/theme.css`).
  Each layer of the app can add its own `app/css/tailwind.css`; `modules/tailwind` imports them all, base layer first.
- The brand and status base colours (`--color-primary`, …, `--color-positive`) come from the module's
  `uiTheme.colors`, scoped through `--color-<name>-rgb`; the status ones keep gentl's values until the families have
  moved to the roles.
- Default to a complete Lucide class such as `i-lucide:search`. Use Material Symbols for filled or specialized
  glyphs, VSCode Icons for file formats and Emojione for flags. Keep the layer on these four collections.
  Hosts can add packs or use `i-custom:<name>` for SVGs in `client/assets/icons`. For runtime names, see
  [IconRenderer](docs/en-US/icons.md).
- A subtree that re-themes a colour (a DynamicGrid's UI theme) sets the base variable and carries
  `data-theme-scope="primary"` (or `secondary`, `positive`, …) so the derived tokens (`primary-ink`, `-hover`, …) are
  computed again on it.

## Dates

Dates are native `Temporal` values: calendar days are `Temporal.PlainDate`, zoned date-times `Temporal.ZonedDateTime`, timestamps `Temporal.Instant`. Use the helpers in Utilities `shared/utils/date.ts` (`today`, `now`, `toPlainDate`, `toZonedDateTime`, `toInstant`, `startOf`, `formatDatePattern`, ...). Never add dayjs or a dayjs-shaped wrapper. The breaking changes and the codemod for apps are in [Utilities docs/date-migration.md](../Utilities/docs/date-migration.md).

<!-- gentl-catalog:start -->
## API lookup

From a prepared Nuxt host, run `bun run catalog Btn` or `bun run catalog --search "keywords"`.
If the host has no catalog script, run `bun <Utilities directory>/scripts/catalog.mjs` with the same arguments.
Check `propDetails`, `models`, `eventSignatures`, `slots` and `uiCallbacks` before composing a component. Defaults are source expressions before host overrides. Inspect the source for any `unresolved` entries.

This layer has 261 components (including internal files) and 71 callable or constructable exports. Pass several names in one command to share compiler work.

- `Btn` ([source](app/components/Button/Btn.vue))
- `Checkbox` ([source](app/components/Checkbox/Checkbox.vue))
- `Dialog` ([source](app/components/Dialog/Dialog.vue))
- `FileInput` ([source](app/components/Inputs/FileInput/FileInput.vue))
- `useArk` ([source](app/composables/useArk.ts))
- `useZod` ([source](app/composables/useZod.ts))

- `bun run catalog --recipe ui/remote-list` — Search a remote customer list with a minimum query length, debounce and request cancellation.
- `bun run catalog --recipe ui/validated-form` — Validate text, a selection and a file together with Zod and focus the first invalid field.
- `bun run catalog --recipe ui/ark-form` — Validate nested address fields with ArkType and a named form scope.

<!-- API digest 50edeeded94625e5c81d3c8d3c5df3ac63571f74ee28c62a2415baf8911fcf1c -->
<!-- gentl-catalog:end -->
