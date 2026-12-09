# UI layer agent rules

The layer is moving from UnoCSS (Wind3 + attributify) to Tailwind 4, family by family, on the 2.3-vapor branch.
Until the engine switches, UnoCSS runs `presetWind4`, whose output matches Tailwind 4, so a class written in Tailwind 4
spelling works now and after the switch. Breaking changes are fine in the Vapor release.

## Component pattern (reference: `app/components/Checkbox`)

Every component a family pass touches ends up like Checkbox:

1. **No attributify.** Move every attribute into `class`, by hand, with a review of each element. `bun run
guard:attributify` lists what's left (report-only until the families are done; `--strict` fails).
2. **Tailwind 4 spelling only.** `px-2` not `p-x-2`, `text-red-500` not `color-red-500`, `opacity-50` not `op-50`,
   `w-[8px]` not `w-8px`, `size-5` for equal sides, `bg-(--x)` for a variable, one class per variant instead of a
   variant group (`hover:(a b)`), no `--apply` or `theme()`. `bun run guard:spelling` asks Tailwind 4 itself which
   classes it can't build (`--strict` fails; pass a glob to check one family:
   `bun run guard:spelling 'app/components/Checkbox/**'`).
3. **Colours by role.** Paint each role with its token from `app/css/theme.css`, following
   `docs/ui-colour-roles.md`: `primary-ink` for anything drawn on the surface (checked controls included), `primary`
   only as a fill under `on-primary` text, `focus-ring` / `focus-ring-inset` for focus, `ink` / `muted` / `subtle` /
   `faint` / `line` for greys, `danger` for errors. No raw palette classes (`neutral-*`, `sky-*`, hex) and none of the
   legacy names (`bg-ca`, `color-ca`, `border-ca`, `true-gray`, `negative`, `flex-center`, `fit`, `disabled`).
   `app/css/legacy.css` keeps those names for apps that are still migrating; the layer never loads it.
4. **One `tv()` theme per component**, in `<component>.theme.ts` next to it, made with `tv` from `app/theme/tv.ts`
   (tailwind-variants lite + tailwind-merge, as in gentl-solid):
   - `slots` name the parts (`base` is the root); `variants` carry size, colour and state; `compoundVariants` the
     combinations; `defaultVariants` the defaults.
   - Export the theme (`checkboxTheme`) and a typed `ui` map of its slots
     (`type ICheckboxUi = Partial<Record<keyof typeof checkboxTheme.slots, string>>`).
   - Start the file with `// @unocss-include` so UnoCSS reads its classes.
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

Menu, MenuProxy, MenuConfirmation and Tooltip never use their parent element as the trigger. Render the trigger in the
`#trigger` slot and bind its `props` (`<template #trigger="{ props }"><Btn v-bind="props" /></template>`); merge two
sets for a menu and a tooltip on one element (`v-bind="{ ...menuProps, ...tooltipProps }"`). When the trigger can't be
in the slot, pass `target` / `referenceTarget` (an element ref), or use `manual` / `virtualConfig`. Name the slot
variable `triggerProps` in a component whose script has `props`, so it doesn't shadow them.
`bun packages/UI/scripts/guards/popup-trigger.ts [paths]` fails on a popup inside its would-be trigger;
`bun packages/UI/scripts/codemods/popup-trigger.ts [--write] <paths>` rewrites them. Consumer guide:
`docs/en-US/popups.md`.

## Themes and scopes

- `app/css/theme.css` is gentl-solid's role tokens as `light-dark()` pairs on `:root`; `color-scheme` follows the
  `.dark` class the app sets on `<html>`. At the Tailwind 4 switch its `:root` token block becomes `@theme` (the
  spelling guard already compiles it that way).
- The brand and status base colours (`--color-primary`, …, `--color-positive`) still come from `colors.scss` and the
  UnoCSS theme, scoped through `--color-<name>-rgb`; the status ones keep gentl's values until the families have moved
  to the roles.
- A subtree that re-themes a colour (a DynamicGrid's UI theme) sets the base variable and carries
  `data-theme-scope="primary"` (or `secondary`, `positive`, …) so the derived tokens (`primary-ink`, `-hover`, …) are
  computed again on it.

## Dates

Dates are native `Temporal` values: calendar days are `Temporal.PlainDate`, zoned date-times `Temporal.ZonedDateTime`, timestamps `Temporal.Instant`. Use the helpers in Utilities `shared/utils/date.ts` (`today`, `now`, `toPlainDate`, `toZonedDateTime`, `toInstant`, `startOf`, `formatDatePattern`, ...). Never add dayjs or a dayjs-shaped wrapper. The breaking changes and the codemod for apps are in [Utilities docs/date-migration.md](../Utilities/docs/date-migration.md).
