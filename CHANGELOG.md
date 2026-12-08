# Changelog

All notable changes to `@gentl/ui` are documented here.

## Unreleased

A visual refresh of the Table and QueryBuilder, plus rendering performance work on large
tables. Projects that use `<Table>` through its props, `columns` and cell slots (`#status`,
`#row-actions`, ...) need no code changes: slot names and slot props are unchanged.

### Breaking

Most of these only affect deeper integrations. The `archive` event affects every page that handles
Archive in `CrudBtns` or `MainBar`: check those before upgrading.

| Change | Who is affected | Migration |
| --- | --- | --- |
| `TableColumn.semiFrozen` removed, also from the saved layout state (`ITableStateColumn`) | Code reading or setting it | Use `column.frozen`. The columns before the frozen one are handled by the table. Old saved layouts containing `semiFrozen` are ignored. |
| `column.freeze(columns, scope)` is now `freeze(columns)` | Direct callers of `freeze` | Drop the second argument. Freezing no longer rewrites column widths to px, nor writes `left` / `position` into `headerStyle` / `cellStyle`. |
| `TableCell.vue` deleted | Anyone rendering `<TableCell>` | It was not used by the table. Copy it into the project if needed. |
| `TABLE_DEFAULT_PROPS.ui.cellClass()` no longer returns `rowBorderedFirst` / `rowBorderedLast`; `bottomClass()`'s `loading` / `limitReached` are empty | Custom `ui.cellClass` / `ui.bottomClass` using those parts of `defaults` | Remove the references. Those classes never applied (their selectors did not match). |
| Rows render the cell, `row-actions` and `row-inside` slots from the Table's own slots | Projects rendering `TableContent` / `TableRow` themselves (e.g. a `#row` override passing slots to `<TableRow>`) | Pass these slots to `<Table>`. `TableRow` ignores slots passed to it, its `inner` slot and `isVisibleByColumnField` prop are gone, and `TableContent` no longer accepts cell / `row-actions` / `row-inside` slots. |
| `useQueryBuilderStore().queryBuilderElRect` removed | Custom code using the query builder store | Measure `queryBuilderEl` when needed. |
| Test ids: `data-cy="clear-sorting"` removed (each sort chip is `remove-sorting`); `data-cy="sort-outline"` only exists while the column is sorted; the filter chips' "No filters" text is gone | E2E tests | Update the selectors. |
| Notification titles render as text, not HTML (`notify({ title })` used `v-html`, an XSS sink for server, user or LLM text) | Callers passing markup in `title` | Pass plain text. For rich content use `componentBelow`. |
| `CrudBtns` and `MainBar` emit `archive` when an Archive is confirmed (it was emitted as `delete`, so Archive and Delete could not be told apart) | Code handling Archive through `@delete` | Listen to `@archive` for the Archive action and keep `@delete` for Delete. `MainBar` now also forwards `archive` and `restore`. |

### Added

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
- **Form shortcuts:** E and Ctrl/Cmd+E reach one form instead of every form on the page: the form
  holding the focus, otherwise the last mounted form that is shown and whose button can act now (cancel
  while editing, an enabled edit while not editing), inside the dialog or menu holding the focus when there
  is one. Ctrl/Cmd+E no longer cancels a form whose cancel button is not shown, except in a form without edit
  controls, which is always editing: with the focus inside it, Ctrl/Cmd+E runs its `reset` and emits `cancel`.
  A form in a closed Drawer, Dialog or `v-show` container does not take E or Ctrl/Cmd+E.
- **Form Cancel button** runs the form's `reset` too, like its Ctrl/Cmd+E shortcut (before, a click only ended the
  editing and emitted `cancel`). A parent that resets in `@cancel` can drop that handler or pass `reset` instead.
- **Accessible names:** an icon-only `Btn` is no longer named by its `name` prop. `name` is the form field
  name (such as `submit`), so it was read aloud as the button's name. A `Btn` with only `name` now has no
  `aria-label`: give it a `label`, a `tooltip` or an `aria-label`. A tooltip does not replace the text of a
  `#label` slot as the name.
- **`utc` default of DatePicker, DateInput and DateTimeFullInput:** without a configured component default,
  it follows `runtimeConfig.public.useUtc`, the same setting the filters and formatters read. Apps that set
  `useUtc: true` now get UTC pickers and inputs; pass `utc: false` to keep local ones.
- **Tree search** matches the label as a substring (Fuse extended search token `'`), like List. Before, it
  matched fuzzily. Set `searchConfig.fuseSearchToken` to change it.
- **Notifications** stay 3000 ms by default (was 2500 ms).
- **Drawer** wraps its content in a scrolling `.drawer-content` element, and a closed drawer is
  `visibility: hidden`, so its content leaves the tab order and the accessibility tree.
- **`#loading` slot of Section and Tree** renders only while loading, like the built-in skeleton.
- **i18n:** new keys; `table.noFilters` is no longer used. Projects overriding the UI translations should add:
  - `general.clear`, `general.expand`, `general.collapse`, `general.showPassword`,
    `general.hidePassword`, `general.back`, `general.menu`, `general.home`, `general.language`;
  - `table.totalsLabel`, `table.noSavedLayouts`, `table.firstPage`, `table.previousPage`, `table.nextPage`,
    `table.lastPage`, `table.moveToTop`, `table.searchHelp`, `table.freezeColumn`;
  - `queryBuilder.emptyGroup`, `queryBuilder.condition`, `queryBuilder.removeCondition`,
    `queryBuilder.removeGroup`;
  - `misc.createFile`, `misc.createFolder`;
  - `dateSelectors.year`, `dateSelectors.previousYear`, `dateSelectors.nextYear`, `dateSelectors.earlierYears`,
    `dateSelectors.laterYears`, `dateSelectors.previousMonth`, `dateSelectors.nextMonth`;
  - `pivot.filter`, `pivot.expandGroup`, `pivot.collapseGroup`.

### Fixed

- Header and rows drifting apart with a frozen column after resizing, autofit or
  selection: the sticky offsets are now derived from the current column widths.
- The column resize guide spans the whole table again.
- Selected rows no longer show the content scrolling underneath frozen cells / row actions.
- The QueryBuilder dialog's drag ghost follows the pointer (fixed positioning) and the drop
  indicator no longer jumps out of bounds between rows or over the root group.
- The pagination limit notice, the pagination loader and the bottom bar layout.
- Menu: a trigger click on an open menu goes through `beforeHideFnc` and `persistent`, and Escape force-closes
  only a `persistent` menu (others run `beforeHideFnc`). `cover` centres the menu on its reference for every
  placement (it was one reference height too high on `top`), and a `vh` `maxHeight` is applied.
- Menu honours `noClose` and `transitionClass`; MenuConfirmation forwards `boundary`, `ignoreClickOutside`,
  `noBounce`, `noClose`, `noMove`, `noTransition`, `transitionClass` and `trigger` to its menu.
- Dialog no longer adds an `animationend` listener on every bounce.
- A Dialog that mounts open (DialogHost / `useDialog()` entries, `v-if` with `v-model` true) locks the
  background scroll. Before, it never locked it, and its close released the lock of another open dialog.
- A Menu open at the first render no longer fails the server render (`HTMLElement is not defined`), and Menus
  and Dialogs open at the first render hydrate without a style mismatch (floating position, z-index).
- Notifications: equal notifications with a new subtitle array are merged into the counter, a `timeout: 0`
  notification no longer runs a timer or renders a `NaN` progress, and corner placements keep rows on screen.
- A loading Btn is `aria-busy` and ignores keyboard activation and implicit form submission too (no click
  event, submit or navigation), not only pointer clicks on its overlay.
- Burger is `type="button"` (it submitted an enclosing form), exposes `aria-expanded` and renders the open
  state in server HTML.
- ButtonGroup keeps a per-button `disabled` from `buttons`, and `ui.activeStyle` applies without `v-model`.
- CopyBtn forwards `disabled` and `loading`; a disabled CopyBtn no longer copies.
- Chip renders consumer `#tooltip` slot content (it showed an empty bubble).
- NumberInput and CurrencyInput step buttons stop at `min` / `max`. A step past a bound emitted the
  out-of-range value, which the mask then rewrote (at `min` 0, −0.5 became 0.5).
- TextArea `autogrow` follows the prop after mount; turning it off returns the field to its `rows` height.
- DatePicker hydrates in the server's time zone: today, the month an empty picker opens on, and the selected
  days, events and `disabledDays` / `allowedDays` entries given as instants (a timestamp or a date string with
  a zone) are placed on the server's day while the page hydrates, then on the browser's day. `Date` / `Dayjs`
  values and function rules are read in the zone the code runs in, so build them the same on server and client.
- `Tree` `collapseConfig.btnProps` accepts ARIA attributes, so an `aria-label` there names the collapse button
  without a cast.
- DatePicker, DateInput and DateTimeFullInput `allowedDays` / `disabledDays` arrays accept instants (timestamps
  and date strings with a zone) in their types, not only `Dayjs`.
- MonthSelector with an empty model shows and is named by today's month (the button was blank). MonthSelector
  and YearSelector read stored instants and today in the server's zone while hydrating, like MonthSelectorGrid,
  so they no longer mismatch near a month or year boundary. In `utc` mode today is UTC too, so MonthSelector and
  MonthSelectorGrid mark the UTC month as current in every zone.
- Table: restoring a saved page size other than the default together with its page no longer jumps to page 1.
- Table `applyQueryParams` keeps the page its `skip` sets: a `take` with a `skip` (`take=20&skip=60`) opens
  page 4, also when the call clears the search or the query builder. The search, filter and page size resets
  moved it back. The table no longer logs `Query params change` to the console.
- Table header filter menu: a filter whose value was typed and cleared just before the menu closed is removed
  with the other empty filters. The cleared value reached the filter after the menu closed and brought it back.
- TimeInput: a second click on the clock icon closes the picker, like the DateInput and ColorInput icons. The
  picker did not get `ignoreClickOutside`, so the press closed it and the click opened it again.
- CurrencyInput, DateInput and the other masked inputs with the default `emptyValue` no longer emit
  `undefined` when the parent sets `null`. Both are empty, so this is no change.
- TimeInput and CurrencyInput use the shared clear button, so a `clearConfirmation` menu opens like in the other
  inputs.
- Pivot:
  - the worker filters app number types (`dataTypeExtend.numberDataTypes`) by value, like the main thread
    (`in [15]` also kept `1.5`);
  - while hydrating in another zone, `Date` / `Dayjs` values keep their own calendar day in date groups, and
    date filters read instants in the server's zone, so the server and the browser show the same rows and
    totals. A Pivot with an active date filter recomputes after mount.
- Utilities filtering:
  - `filterData`, `useFiltering().filterData` and `handleFilter` accept a `timeZone` option, in which a local
    (`useUtc: false`) filter reads serialized instants;
  - `useFiltering().handleFilter` uses the same comparison as `filterData`: `in` compares whole values (it
    matched substrings), a value that is no boolean equals nothing, and list values compare item by item;
  - `eq` on number types uses the same number rule as `in`: `''` no longer equals `0`, and every number type
    (currency, decimal, duration, app types) compares by value.
  - `handleFilter` reads dates like `filterData`: `gt`, `gte`, `lt` and `lte` compare instants (it compared
    `YYYY-MM-DD` days), while `eq` and the list comparators still compare days, so `lte` 15 June excludes
    15 June 10:00;
  - `in.every` compares typed lists item by item (number types, booleans and dates by value or day), so it
    matches on currency, decimal, duration, `fullDateTime` and app types again;
  - the text comparators read a number `0` as the text `0`: `contains 0` matches a row holding `0`, and a `0`
    typed as the value no longer matches every row.

### Performance

- Mounted rows only re-render when their own data changes. Previously every virtual scroll
  update, and every re-render of the Table, re-rendered all mounted rows (forwarded dynamic
  slots). Scrolling ~10 rows went from 1,334 row renders to 10.
- Plain cells no longer mount a component each: a row mounts 8 components instead of 19.
- Resizing a table with fixed-width columns no longer re-renders its rows.
- Combined with the cached `Intl` formatters in `@gentl/utilities`, jumping to a new part of
  a large table went from 122-189ms to ~80ms and a one-row scroll step from 24-27ms to
  7-13ms (development build, 1,000 rows).
