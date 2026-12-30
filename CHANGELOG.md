# Changelog

All notable changes to `@gentl/ui` are documented here.

## Unreleased

A visual refresh of the Table and QueryBuilder, plus rendering performance work on large
tables. Projects that use `<Table>` through its props, `columns` and cell slots (`#status`,
`#row-actions`, ...) need no code changes: slot names and slot props are unchanged.

### Breaking since v2.1

Every project moving from v2.1 to 2.3 needs to check these. They cover UI and the Utilities version it loads.

| Change | Who is affected | Migration |
| --- | --- | --- |
| `ui-config.ts` and `utilities-config.ts` are read from the layer's `app/` folder, no longer from its root. A file left in the root is ignored without a warning, so its settings, custom comparators and data types are missing | Projects and layers with either file | Move `ui-config.ts` to `app/ui-config.ts` and `utilities-config.ts` to `app/utilities-config.ts`, and adjust the relative imports inside them (`./app/utils/x` becomes `./utils/x`). |
| The generated files are written to `.nuxt/` instead of `generated/` in the project root. `utilsConfig.ts` is now `client-utilsConfig.ts` and `server-utilsConfig.ts`, `components-by-name.ts` is gone, and `$utilsConfig` no longer resolves in server code | Imports by path from `generated/`, own aliases or `tsconfig` paths to it, and server code using `$utilsConfig` | Import from the aliases, which keep their names: `import { uiConfig } from '../generated/uiConfig'` becomes `import { uiConfig } from '$uiConfig'`; the others are `$utilsConfig`, `$comparatorEnum` and `$dataType`. Remove own aliases to `generated/`, then delete the folder and its `.gitignore` entry. |
| The `NON_VALUE_COMPARATORS`, `BOOLEANISH_COMPARATORS` and `SELECTOR_COMPARATORS` constants are no longer exported; functions that return the array replace them | Code using the constants, auto-imported or imported from `shared/constants/comparators-by-category.const` | Call `getNonValueComparators()`, `getBooleanishComparators()` or `getSelectorComparators()`: `SELECTOR_COMPARATORS.includes(comparator)` becomes `getSelectorComparators().includes(comparator)`. They are auto-imported in the app (not in server code) from Utilities' `app/constants/comparators-by-category.const`, and take an optional array of extra comparators to add. |
| `NUMBER_COMPARATORS` is removed | Code using the constant | Call `getComparatorsByDataType('number')`, which returns the same list unless the project overrides it in `comparatorsByDataType`. |
| The `general` group of `utilities-config.ts` is no longer read. `transliterate`, `useUtc` and `domain` are in `runtimeConfig.public`, and **`transliterate` is now on by default** (it was off). Client-side search and filters then also match Cyrillic with Latin (`beograd` finds `Београд`). Letters with diacritics match their base letter either way | Projects that set `general`, and every project that searches or filters on the client | Move the values to `runtimeConfig: { public: { transliterate: false, useUtc: true, domain: '...' } }` in `nuxt.config.ts`; `transliterate: false` keeps the v2.1 matching. |
| `$date()` no longer follows the `useUtc` setting: without `{ utc: true }` it is always local time. The date inputs and `DatePicker` do not read `runtimeConfig.public.useUtc` either | Projects that had `general.useUtc: true` | Pass it: `$date(value, { utc: true })`. For the components, set their `utc` prop default in `app/ui-config.ts`: `datePicker: { props: { utc: true } }`, and the same for the date inputs. |
| Most of Utilities' and UI's `shared/` moved to `app/`: `composables`, `constants`, `enums`, `i18n`, most `functions`, `models`, `types` and `utils`. The small checks (`is-numeric`, `is-url`, `is-booleanish`, `is-valid-date`, `safely-evaluate`, `traverse-children`, `replace-non-alphanumeric`) moved from `shared/functions` to `shared/utils`, and `transliterate` to `app/utils` | Direct imports such as `#layers/utilities/shared/...` or `#layers/ui/shared/...` | Change `shared/` to `app/` in the path (`#layers/utilities/shared/utils/custom-defu` becomes `#layers/utilities/app/utils/custom-defu`), or drop the import in app code, where these are auto-imported. |
| Server code only auto-imports `$date`, `$t`, `generateUUID`, `z`, lodash's `get`, `set`, `isNil`, `pick`, `omit`, `isEmpty` and `isEqual`, and the `Datetime`, `IItem` and `ObjectKey` types from Utilities. The layers also turn off Nitro's folder scan, which includes the project's own `server/utils` | Server routes and plugins using other helpers, or the project's own `server/utils`, without an import | Import them. To scan the project's `server/utils` again, set `nitro: { imports: { dirsScanOptions: { fileFilter: file => !file.includes('node_modules') } } }` in the project's `nuxt.config.ts`. |
| `VirtualScrollerGrid.vue` and `BtnOrNuxtLinkResolver.vue` are removed | Anyone rendering them | Use `<VirtualScroller virtualize-columns>` with `rows` and `columns` instead of the first, and `<Btn :to="...">` for a button that is a link. |

### Breaking

These only affect deeper integrations. None of them are used by the apps in this monorepo, except the `]]` escape
in filter strings, which reaches every backend that parses `filters` / `qb`.

| Change | Who is affected | Migration |
| --- | --- | --- |
| `TableColumn.semiFrozen` removed, also from the saved layout state (`ITableStateColumn`) | Code reading or setting it | Use `column.frozen`. The columns before the frozen one are handled by the table. Old saved layouts containing `semiFrozen` are ignored. |
| `column.freeze(columns, scope)` is now `freeze(columns)` | Direct callers of `freeze` | Drop the second argument. Freezing no longer rewrites column widths to px, nor writes `left` / `position` into `headerStyle` / `cellStyle`. |
| `TableCell.vue` deleted | Anyone rendering `<TableCell>` | It was not used by the table. Copy it into the project if needed. |
| `TABLE_DEFAULT_PROPS.ui.cellClass()` no longer returns `rowBorderedFirst` / `rowBorderedLast`; `bottomClass()`'s `loading` / `limitReached` are empty | Custom `ui.cellClass` / `ui.bottomClass` using those parts of `defaults` | Remove the references. Those classes never applied (their selectors did not match). |
| Rows render the cell, `row-actions` and `row-inside` slots from the Table's own slots | Projects rendering `TableContent` / `TableRow` themselves (e.g. a `#row` override passing slots to `<TableRow>`) | Pass these slots to `<Table>`. `TableRow` ignores slots passed to it, its `inner` slot and `isVisibleByColumnField` prop are gone, and `TableContent` no longer accepts cell / `row-actions` / `row-inside` slots. |
| `useQueryBuilderStore().queryBuilderElRect` removed | Custom code using the query builder store | Measure `queryBuilderEl` when needed. |
| A `]` inside a filter value is written doubled (`]]`) in the `filters` / `qb` strings: the URL, saved layouts and the `queryParams` given to `getData` | Backends and custom `modifiers.extractFiltersFromUrl` that read `[field].[comparator].[value]` | Scan a token left to right: `]]` is a literal `]`, and a `]` without a pair ends the token. Strings saved before this change with a value ending in `]` (it was written single, so the value ends in `]]`) are no longer read correctly, and that value takes the filters after it; resave those filters. |
| Test ids: `data-cy="clear-sorting"` removed (each sort chip is `remove-sorting`); `data-cy="sort-outline"` only exists while the column is sorted; the filter chips' "No filters" text is gone | E2E tests | Update the selectors. |

### Added

- **`GENTL_UTILITIES_REF`**: a project can choose the branch, tag or commit of Utilities that UI loads, in its `.env`
  or the environment. The default stays the `2.3` branch.
- **`ChipInput`**: free values as chips inside the field. Enter, Tab or leaving the field adds what was typed,
  Backspace in an empty field removes the last chip, and a pasted list splits on new lines, tabs and `;` (texts also
  on `,`). With a number `dataType`, each value is parsed by the locale and a comma never splits. The Table filter
  and the query builder use it for `in` / `not in` values when the column has no `getDistinctData`; a comma inside a
  value is escaped in the URL, so it stays one value after a reload.
- **`Dialog` handles the focus**: a dialog with its overlay moves the focus to its first field as it opens
  (to the dialog itself after a touch, so no virtual keyboard comes up), keeps Tab and Shift+Tab inside and
  gives the focus back to the element that opened it as it hides. The first field opens its picker (a `Selector`
  list, a `DateInput` calendar) as it does on any focus; `quietFocus` keeps it closed, and `noAutofocus` focuses
  the dialog instead of the field. A menu opened from the dialog keeps its own keys. `noOverlay` dialogs and the
  dialogs `MenuProxy` renders on small screens are left alone; `noFocusTrap` switches it off for one dialog, or
  for all of them through the `dialog` props in the UI config.
- **`TableColumn.filterLabelFormat`**: formats a filter's value in its labels (the filter chip, the query
  builder and the header filter tooltip) without changing the cell, for example a date-time filter that shows
  only the day. Called like `format`, falls back to it. The filter chip no longer calls `filterFormat`, which
  stays the value client-side filtering compares.
- **`Stepper` and `Step`**: a step indicator for wizards and multi-step flows, declared like `Tabs`:
  `<Stepper v-model="step"><Step name="account" label="Account">...</Step></Stepper>`. `v-model` holds the
  active step's `name`; each `Step` takes `label`, `description`, `icon`, `disabled` and `error` and renders its
  content only while active. The `Stepper` supports `horizontal` / `vertical` orientation, `labelPlacement`
  (`end` / `bottom`), `size` and `linear` (no clicking ahead of the furthest reached step), overrides the step
  parts with the `#indicator`, `#label` and `#description` slots, and exposes `next`, `prev`, `hasNext` and
  `hasPrev`. Every part is styleable through `ui` with `is-active`, `is-completed`, `is-upcoming`, `is-error`
  and `is-disabled` state selectors. Steps register through `provide` / `inject` (no slot VNode inspection), so
  the server renders the full navigation and the structure stays compatible with Vue Vapor.

### Changed

- **Table defaults:** no zebra rows, a white header in light mode, lighter borders, and the
  column menu button only shows on hover (or while the column is sorted / filtered).
- **Numeric columns are right-aligned**: `decimal`, `currency`, `percent` and every type in
  `dataTypeExtend.numberDataTypes`, in the header, cells and totals. Cell slots in those
  columns are right-aligned too; add `justify-start` to the slot content if that is unwanted.
- **`bordered`** now draws a rounded frame around the header, rows and totals. It previously
  had almost no effect, so tables already setting it will look different.
- **Totals:** the row is hidden when no visible column has a total, a total of `0` is shown
  (it was blank), and the first data column shows a "Total" label when it has no total itself.
- **Row count:** numbers are formatted and the page range starts at 1 (`26 - 50`).
- **Top bar and toolbar:** search, filter conditions, "Remove filters" and export share one
  row. Sorting shows as removable chips (click to remove) instead of a "Clear sorting" button.
- **Column menu, search help, column picker, layout picker, save dialog and export menu**
  were restyled; the column picker's heading now says "Available columns".
- **QueryBuilder:** "Add condition" pre-fills the first column and focuses its field, empty
  groups show a hint, the inline "AND" is hidden until there are two conditions, and the
  condition popover got a header and even spacing.
- **Editing:** Esc cancels cell / row editing even after focus has left the table, unless a
  menu or dialog is open (those close first).
- **i18n:** new keys `table.totalsLabel`, `table.noSavedLayouts`, `queryBuilder.emptyGroup`,
  `queryBuilder.condition`; `table.noFilters` is no longer used. Projects overriding the UI
  translations should add the new keys.

### Fixed

- Header and rows drifting apart with a frozen column after resizing, autofit or
  selection: the sticky offsets are now derived from the current column widths.
- The column resize guide spans the whole table again.
- Selected rows no longer show the content scrolling underneath frozen cells / row actions.
- The QueryBuilder dialog's drag ghost follows the pointer (fixed positioning) and the drop
  indicator no longer jumps out of bounds between rows or over the root group.
- The pagination limit notice, the pagination loader and the bottom bar layout.
- A filter value with a `,`, `(`, `)` or `]` no longer breaks reading the filters back from the URL, saved state
  or a layout. A value with a comma made the table fail to load; a `]` cut the value short.
- Negated query builder groups (`not_and(...)`, `not_or(...)`) are read back. Reloading a page with one froze it.
- A filter with an unknown comparator in the URL or a saved layout no longer breaks the table: that filter is skipped
  and the others still apply. An unclosed group is kept and takes the rest of the string, and a value cut off by the
  end of the string is read as no value.
- Negated groups whose filters have no value are left out of the filter string (`not_and()`), like `and()` / `or()`.
- Tab in a `List` inside a dialog (e.g. the column picker) moves the focus instead of closing the dialog; in a menu
  it still closes the menu. Enter on a focused button or link inside a `List` activates it.
- `PageDrawer` without a `width` uses the configured `pageDrawer.props.width` (280 by default); it was always 400.
  Set the width in the config to keep the wider drawer.

### Performance

- The Table has one copy button that moves to the hovered cell, instead of a hidden one in every cell.
- Autofit applies the widths of all columns at once, so the rows re-render once and not once per column.
- Mounted rows only re-render when their own data changes. Previously every virtual scroll
  update, and every re-render of the Table, re-rendered all mounted rows (forwarded dynamic
  slots). Scrolling ~10 rows went from 1,334 row renders to 10.
- Plain cells no longer mount a component each: a row mounts 8 components instead of 19.
- Resizing a table with fixed-width columns no longer re-renders its rows.
- Combined with the cached `Intl` formatters in `@gentl/utilities`, jumping to a new part of
  a large table went from 122-189ms to ~80ms and a one-row scroll step from 24-27ms to
  7-13ms (development build, 1,000 rows).
