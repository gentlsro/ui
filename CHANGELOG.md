# Changelog

All notable changes to `@gentl/ui` are documented here.

## Unreleased

The 3.0 release: the layers run on Vue 3.6 and Nuxt 4.7 (components compile as VDOM for now, written to switch to Vapor later), dates are native `Temporal`, every
themed component takes a `ui` class map, popups open from a `#trigger` slot, and lodash, dayjs, Floating UI and
TanStack Virtual are gone. It also carries the 2.3 Table and QueryBuilder refresh.

### Breaking

Every app needs changes. [Upgrading to 3.0](docs/en-US/migration-3.0.md) lists them with the migration
steps and the order to do them in; the table below is the summary.

| Change | Who is affected | Migration |
| --- | --- | --- |
| Vue 3.6 and Nuxt 4.7 are required; use what UI components expose (`element`, `focus()`) instead of `$el` and the other instance properties, which go away once they switch to Vapor | Every app; code using `componentRef.$el` | Upgrade the runtime; use the exposed `element` / `focus()`. See [Runtime](docs/en-US/migration-3.0.md#runtime). |
| A Dialog is a native modal `<dialog>`: content appended to `document.body` is inert while one is open | Code appending popups or ghosts to the body | Append to `getLayerHostEl()`. |
| `Notifications` is mounted by the UI layer, like `TooltipHost` | Apps rendering `<Notifications />` themselves | Remove it. |
| Tailwind 4 spelling and role tokens; the themed components no longer use attributify | Classes passed to UI components, CSS using gentl's old colour names | Write Tailwind 4 names and role tokens. See [Tailwind 4](docs/en-US/migration-3.0.md#tailwind-4-spelling-and-role-tokens). |
| `ui` is a map of class strings for every themed component; the `*Class` / `*Style` callbacks and the `*_DEFAULT_PROPS` constants are removed | Every `ui` prop and app config `props.ui` | Rewrite the callbacks as class maps. See [`ui` class maps](docs/en-US/migration-3.0.md#ui-is-a-map-of-class-strings). |
| In the themed components, state classes (`is-*`, `has-*`, `variant--*`) became `data-slot`, `data-state`, `data-*` and ARIA attributes | CSS and E2E selectors | Use the attributes. See [the selector table](docs/en-US/migration-3.0.md#state-classes-became-data-attributes). |
| InputWrapper renders one markup: the `input-wrapper__regular` / `__inside` / `__inline` classes, `.control` and `.input-wrapper__focusable` are gone; border colour and radius are CSS variables | CSS and tests on input internals; `ui.borderRadius` / `borderColor` | Use `data-layout`, the `data-slot` parts, `[data-slot="control"]`, `[data-focusable]` and `--input-border*` / `--input-radius`. See [Inputs](docs/en-US/migration-3.0.md#inputs). |
| Dialog no longer accepts `manual` | Controlled dialogs and wrappers | Remove `manual`, keep `v-model` or exposed methods and review explicit targets. See [Dialog](docs/en-US/migration-3.0.md#dialog-no-longer-takes-manual). |
| Dialog, Menu, MenuProxy, MenuConfirmation and Tooltip no longer use their parent element as trigger | Every popup nested in its trigger | Run the `popup-trigger` codemod and use `#trigger`. See [Popups](docs/en-US/migration-3.0.md#popups-open-from-their-trigger-slot). |
| Menu and Dialog elements no longer carry `hide()`; `useDialogLayout` takes a host getter; `useDialog()` needs a `<DialogHost>` | Code calling a `.floating-element`'s `hide()`; direct callers of these helpers | Use `$hide({ target })`, scope explicit targets with an optional host getter, render `<DialogHost :dialogs />`. See [Overlays](docs/en-US/migration-3.0.md#overlays-share-one-layer-stack). |
| Popups are placed by ui-sdk `position()`: the `boundary` prop and the `cover` / `fitWidth` / `matchWidth` / `matchHeightMiddleware` exports of `useFloatingUIUtils` are removed (`fallbackPlacements` stays) | Popups setting `boundary`; code importing those exports | Drop `boundary`; use the `--anchor-width` / `--available-height` variables. |
| Dates are native `Temporal`: `dayjs`, `$date`, `$duration`, `DateValue` and `DurationValue` are removed; DatePicker / DateInput emit `Temporal.PlainDate`, DateTimeFullInput `Temporal.ZonedDateTime` | Every date in the app, and dates sent to APIs | Run the `dayjs-to-temporal` codemod, then check serialized dates. See [Dates](docs/en-US/migration-3.0.md#dates-native-temporal). |
| DatePicker `multi`: every click toggles a day; Ctrl and Shift do nothing special | Multi-date pickers | None, or tell users. |
| RangeInput is a styled slider: the root is a `div`; `id`, `aria-*` and listeners go to the thumb's range input; an array `v-model` makes an interval; `step="any"` and `list` are gone | CSS and tests on `input[type=range]` as the root; native range attributes | Style through `ui` and `data-slot` / `data-disabled`; find it with `getByRole('slider')`. See [Inputs](docs/en-US/migration-3.0.md#inputs). |
| lodash is removed; only `get`, `set`, `has`, `toPath`, `pick`, `omit`, `isNil`, `isEmpty`, `isPlainObject`, `isEqual`, `merge` and `mergeDeepWith` stay auto-imported | Code using any other lodash name | Replace it or import `lodash-es`. See [lodash](docs/en-US/migration-3.0.md#lodash). |
| `useOverflow` comes from Utilities only; `useRefReset`'s `emitName` works only in VDOM components; `useScrollerScroll`, `useQueryBuilderColumnFilters` and `useListKeyboard` take explicit callbacks | Direct callers | See [Other Utilities changes](docs/en-US/migration-3.0.md#other-utilities-changes). |
| Table: no storage key derived from the parent's name | Persisted tables without `storage-key` | Pass the old key (the parent's `name`) as `storage-key`. |
| Table: `loadMetaData` is removed | Tables loading columns or layouts with it | Return them from the first `loadData.fnc` call (`initial: true`). See [Table](docs/en-US/migration-3.0.md#table). |
| Table: header, rows and totals sit in a `.table-grid` element with table / grid roles | Selectors taking them as direct children of the Table root | Select through `.table-grid`. |
| Table: slots and row callbacks take the row type from `rows`; `ITableProps<TRow, K>` | Templates and callbacks that use the slot's `row`, code using `ITableProps<K>` | Remove casts of the slot `row`; callbacks that declare a row type must match the rows. Tables with only `loadData` take the row type from `<!-- @vue-generic {TRow} -->`. See [Table](docs/en-US/migration-3.0.md#table). |
| SheetJS replaced by write-excel-file: `buildPivotCurrentViewSheet` returns `{ rows, merges }` | Direct callers | Read `rows` and `merges`. |
| `useDragAndDrop(options, containerEl)` attaches itself and no longer returns `handleMouseDown` / `handleTouchStart`; `onDragStart` runs when the drag starts | Custom draggable containers | See [Other components](docs/en-US/migration-3.0.md#other-components). |
| KeyboardShortcut takes a `shortcut` prop and renders `<kbd>` elements; Collapse keeps a closed panel in the DOM (`hidden="until-found"`) and drops the `collapse` class | Custom shortcuts; CSS on these components | See [Other components](docs/en-US/migration-3.0.md#other-components). |
| Action buttons default to `sm` (32px, was `xm` 28px): Form submit / cancel / edit, CrudBtns, CrudEditBtn, CrudBtnCancel, the MenuConfirmation confirm button, Confirmation's close; the Pivot configuration drops its undo toast and the "Up to date" badge | Layouts sized around the old button height | None, or pass `size: 'xm'` through `submitBtnProps`, `cancelBtnProps`, `editBtnProps`, `btnProps` or `confirmBtnProps` (prop or app config). See [Other components](docs/en-US/migration-3.0.md#other-components). |
| Removed dependencies: `dayjs`, `lodash-es`, `@floating-ui/vue`, `@tanstack/vue-virtual`, `xlsx`, `sortablejs`, `dragdoll`, `eventti`, `tikki`, `mezr`, `uuid`, `invert-color`, `focus-trap` | Apps importing them through the layers | Add them to the app's own `package.json`. |

#### Coming from v2.1

These landed between v2.1 and 2.3, in UI and the Utilities version it loads. Apps already on 2.3 can skip them. The
migration column gives the 3.0 form.

| Change | Who is affected | Migration |
| --- | --- | --- |
| `ui-config.ts` and `utilities-config.ts` are read from the layer's `app/` folder, no longer from its root. A file left in the root is ignored without a warning, so its settings, custom comparators and data types are missing | Projects and layers with either file | Move `ui-config.ts` to `app/ui-config.ts` and `utilities-config.ts` to `app/utilities-config.ts`, and adjust the relative imports inside them (`./app/utils/x` becomes `./utils/x`). |
| The generated files are written to `.nuxt/` instead of `generated/` in the project root. `utilsConfig.ts` is now `client-utilsConfig.ts` and `server-utilsConfig.ts`, `components-by-name.ts` is gone, and `$utilsConfig` no longer resolves in server code | Imports by path from `generated/`, own aliases or `tsconfig` paths to it, and server code using `$utilsConfig` | Import from the aliases, which keep their names: `import { uiConfig } from '../generated/uiConfig'` becomes `import { uiConfig } from '$uiConfig'`; the others are `$utilsConfig`, `$comparatorEnum` and `$dataType`. Remove own aliases to `generated/`, then delete the folder and its `.gitignore` entry. |
| The `NON_VALUE_COMPARATORS`, `BOOLEANISH_COMPARATORS` and `SELECTOR_COMPARATORS` constants are no longer exported; functions that return the array replace them | Code using the constants, auto-imported or imported from `shared/constants/comparators-by-category.const` | Call `getNonValueComparators()`, `getBooleanishComparators()` or `getSelectorComparators()`: `SELECTOR_COMPARATORS.includes(comparator)` becomes `getSelectorComparators().includes(comparator)`. They are auto-imported in the app (not in server code) and take an optional array of extra comparators to add. |
| `NUMBER_COMPARATORS` is removed | Code using the constant | Call `getComparatorsByDataType('number')`, which returns the same list unless the project overrides it in `comparatorsByDataType`. |
| The `general` group of `utilities-config.ts` is no longer read. `transliterate`, `useUtc` and `domain` are in `runtimeConfig.public`, and **`transliterate` is now on by default** (it was off). Client-side search and filters then also match Cyrillic with Latin (`beograd` finds `Београд`). Letters with diacritics match their base letter either way | Projects that set `general`, and every project that searches or filters on the client | Move the values to `runtimeConfig: { public: { transliterate: false, useUtc: true, domain: '...' } }` in `nuxt.config.ts`; `transliterate: false` keeps the v2.1 matching. |
| The date helpers do not follow the `useUtc` setting (v2.1's `$date()` did) | Projects that had `general.useUtc: true` | Pass it where a day or time must be in UTC: `toZonedDateTime(value, { utc: true })`, `today('UTC')`. `DatePicker` and the date inputs, the filters and the formatters follow `runtimeConfig.public.useUtc`. |
| Most of Utilities' and all of UI's `shared/` moved to `app/`: `composables`, `constants`, `enums`, `i18n`, most `functions`, `models`, `types` and `utils`. The small checks (`is-numeric`, `is-url`, `is-booleanish`, `is-valid-date`, `safely-evaluate`, `traverse-children`, `replace-non-alphanumeric`) moved from `shared/functions` to `shared/utils`, and `transliterate` to `app/utils` | Direct imports such as `#layers/utilities/shared/...` or `#layers/ui/shared/...` | Change `shared/` to `app/` in the path (`#layers/utilities/shared/utils/custom-defu` becomes `#layers/utilities/app/utils/custom-defu`), or drop the import in app code, where these are auto-imported. |
| Server code no longer auto-imports most Utilities helpers. What is left is `z`, `$t`, `generateUUID`, the `Temporal` date helpers, the object helpers that replaced lodash (`get`, `set`, `pick`, `isNil`, `merge`, …) and the `Datetime`, `IItem` and `ObjectKey` types | Server routes and plugins using other helpers without an import | Import them, e.g. from `#layers/utilities/shared/utils/is-numeric`. On Nuxt 5 even these need `experimental: { nitroAutoImports: true }`; see [Runtime](docs/en-US/migration-3.0.md#runtime). |
| `VirtualScrollerGrid.vue` and `BtnOrNuxtLinkResolver.vue` are removed | Anyone rendering them | Use `<VirtualScroller virtualize-columns>` with `rows` and `columns` instead of the first, and `<Btn :to="...">` for a button that is a link. |

#### Already on 2.3

The rows below already landed on 2.3. Most of them only affect deeper integrations. The `archive` event affects every
page that handles Archive in `CrudBtns` or `MainBar`: check those before upgrading.

| Change | Who is affected | Migration |
| --- | --- | --- |
| `TableColumn.semiFrozen` removed, also from the saved layout state (`ITableStateColumn`) | Code reading or setting it | Use `column.frozen`. The columns before the frozen one are handled by the table. Old saved layouts containing `semiFrozen` are ignored. |
| `column.freeze(columns, scope)` is now `freeze(columns)` | Direct callers of `freeze` | Drop the second argument. Freezing no longer rewrites column widths to px, nor writes `left` / `position` into `headerStyle` / `cellStyle`. |
| `TableCell.vue` deleted | Anyone rendering `<TableCell>` | It was not used by the table. Copy it into the project if needed. |
| `TABLE_DEFAULT_PROPS.ui.cellClass()` (removed since, see above) no longer returns `rowBorderedFirst` / `rowBorderedLast`; `bottomClass()`'s `loading` / `limitReached` are empty | Custom `ui.cellClass` / `ui.bottomClass` using those parts of `defaults` | Remove the references. Those classes never applied (their selectors did not match). |
| Rows render the cell, `row-actions` and `row-inside` slots from the Table's own slots | Projects rendering `TableContent` / `TableRow` themselves (e.g. a `#row` override passing slots to `<TableRow>`) | Pass these slots to `<Table>`. `TableRow` ignores slots passed to it, its `inner` slot and `isVisibleByColumnField` prop are gone, and `TableContent` no longer accepts cell / `row-actions` / `row-inside` slots. |
| `useQueryBuilderStore().queryBuilderElRect` removed | Custom code using the query builder store | Measure `queryBuilderEl` when needed. |
| Test ids: `data-cy="clear-sorting"` removed (each sort chip is `remove-sorting`); `data-cy="sort-outline"` only exists while the column is sorted; the filter chips' "No filters" text is gone | E2E tests | Update the selectors. |
| Notification titles render as text, not HTML (`notify({ title })` used `v-html`, an XSS sink for server, user or LLM text) | Callers passing markup in `title` | Pass plain text. For rich content use `componentBelow`. |
| `CrudBtns` and `MainBar` emit `archive` when an Archive is confirmed (it was emitted as `delete`, so Archive and Delete could not be told apart) | Code handling Archive through `@delete` | Listen to `@archive` for the Archive action and keep `@delete` for Delete. `MainBar` now also forwards `archive` and `restore`. |
| `tableExportCsv`, `tableExportXlsx` and `buildPivotCurrentViewSheet` return promises (SheetJS loads on export) | Direct callers | Await them to see completion and handle export failures. |

### Added

- **Pivot groupings**: a row or column field groups by a part of its value (`by` on `PivotItem`: a date by year, quarter,
  month or week, a number by bands, text by its first letter), and one field can be used several times with different
  groupings. The configuration offers them; a date added there starts by quarter. An app that copies items field by
  field has to copy `by` too.
- **Pivot**: `noFilters` hides its filters; `PivotTop` takes `labelled` and an `append` slot.
- **TableLayoutSelector**: `activeId` names the open layout, `getIcon` gives each layout an icon and `customSave` can
  take over saving.
- **npm package**: the layer can be installed as `@gentl/nuxt-ui`, which brings Utilities and all dependencies. See
  [Install from npm](README.md#install-from-npm).
- **`EventCalendar`**: a planner for events, built on `@ui-sdk/core`'s `createSpans` and `stackSpans`. `view`
  (`v-model:view`) is `day`, `week`, `days` (`days` from `date`), `month` or `timeline`; the header's switch offers
  `views` (day, week and month, plus timeline when `resources` are given). `v-model` holds the events
  (`{ id, title, start, end, allDay?, resourceId?, color?, variant?, disabled? }`, any `Datetime`, returned as
  `Temporal.ZonedDateTime` in `timeZone` / `utc`, or as `Temporal.PlainDate` for all-day events); `v-model:date`
  picks the range, `weekStartsOn` and `excludedDays` shape it, `startHour` / `endHour` / `step` / `hourHeight` /
  `hourFormat` the hours. A dragged event follows the pointer while a dashed ghost shows the snapped place it lands
  on. In the hour views, drag an event to move it (also to another day), pull its top or bottom edge to resize it,
  and with `creatable` drag or click empty time to draw one (`createEvent` builds it). All-day and
  multi-day events (also a timed one past midnight) are bars in an all-day lane over the days, and in the month, where
  they move by whole days (also to another week) and all-day ones stretch; `monthEventLimit` caps the bars a day
  shows before "+N more" opens it (when `views` offers `day`). The `timeline` view lays the events of `timelineDays`
  days on rows of `resources` (`hourWidth` wide hours): drag along a row to change the times, to another row to
  change `resourceId`. From the keyboard, the arrows along an event's track move it a step, Shift with them changes
  its end, the arrows across move it to another day, week or row, Enter or Space emits `eventClick`, and with
  `deletable` Delete removes it; every change is announced. `disabled` events, `readonly`, and timed events cut by
  the shown hours or range stay locked. `change` reports each edit with its action and reason; `#header`, `#event`
  and `#footer` slots and the `ui` slot classes restyle it. `#event` gets `compact` when the event is too short for
  more than one line; content taller than an event fades out at its bottom, and tinted and outlined events mark their
  start with a bar in their colour.
  The default `soft` events use a stronger tint without a leading border across all calendar views.
  With `orientation="horizontal"`, day, days and week views put each day on a row. The visible hours fit the
  available width. Use `#day-start` and `#day-end` for row labels and totals. Both slots receive `day`, `events`
  and `bookedMinutes` for the whole calendar day in the display zone. Timed entries count even outside the shown
  hours. Short events keep their drag target when resize handles would cover them. Use Shift and arrow keys
  to resize them. All-day events appear in the lane above the rows and do not count toward booked minutes.
  In the vertical hours, a `#crowded-hour` slot (`day`, `start`, `end`, `events`) folds each hour with more events at
  once than fit side by side (60 px each) into one block over the day's width. Events cut by a folded hour stay locked.
- **`ChipInput`**: free values as chips inside the field. Enter or leaving the field adds what was typed,
  Backspace in an empty field removes the last chip, and a pasted list splits on new lines, tabs and `;` (texts also
  on `,`). With a number `dataType`, each value is parsed by the locale and a comma never splits. The Table filter
  and the query builder use it for `in` / `not in` values when the column has no `getDistinctData`; a comma inside a
  value is escaped in the URL, so it stays one value after a reload.
- **`TreeDms` `contextMenuConfig.deleteConfirmation`**: `'on-request'` deletes at once, and `onItemDelete` may
  answer `{ confirm }` with a question; its button calls `onItemDelete` again with `confirmed: true`. The default
  `'always'` keeps asking before every delete. `ButtonGroup` buttons take a `data-testid`.
- **Tooltip**: entering another tooltip target within 300 ms of a tooltip closing shows it at once.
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
- **Drawer `closeOnEscape`**: Escape closes a drawer that is not absolutely positioned too (by default only an
  absolute one closes). Escape reaches it only while no menu or dialog is open above it.
- **`listKeyboardOptionsKey`** (from `List/composables/useListKeyboard`): `provide` it with
  `{ hideOnTab: false }` so Tab in the Lists below only moves the focus instead of closing the overlay they are in,
  or with `{ submitForm: false }` so Ctrl/Cmd+Enter does not submit the enclosing Form.
- Table: a `group-label` slot draws a group row's name; its toggle and count stay beside it.

### Changed

- Notifications show status through the icon and a countdown clipped to the bottom corners. The left stripe is gone.
- Selector popovers shrink when a search has no results. Menus use the surface background and a clearer edge.
- TimeInput labels the hour and minute wheels and uses smaller numbers and shortcuts.
- NumberInput and CurrencyInput use filled carets with a mouse and keep the wide minus and plus buttons on touch screens.

- Buttons keep their labels visible during loading when an icon is present. Text-only buttons keep the full overlay.
- DeleteBtn is an icon-only trigger by default. It accepts button attributes, a custom trigger and confirmation
  content. CrudBtnDelete remains available with its labeled default. Archive and restore use matching confirmations.
- Touch number and currency fields separate the increment button from Clear.

- List and Tree use ScrollArea overlay scrollbars that appear on hover or scroll. The rows keep their width.
- Collapse keeps the same default header height while loading.
- Date and time pickers, steppers, segmented controls, tabs, pagination, scroll arrows and tree and pivot expanders
  keep their size when pressed. Month and year highlights switch immediately. Action buttons still give press feedback.
- Clear sits at the far right of the field, after dropdowns, calendars and number steps. Number and currency steps use plus and minus on desktop and touch.
- Selector matches the size of Clear and the dropdown icon. Attached menus extend the outline only on outlined fields.
- TimeInput keeps the shortcut buttons outlined and removes the extra border around the strip.

- **Table** shows reload progress directly below the column headers.
- **TreeDms** gives new files and folders a taller name field and a compact cancel button.
- **TimeInput** uses transparent wheels, a scrollable shortcut strip and a trailing clear action.
- **Selector** uses a flat search row with a trailing search or clear icon.

- **List** shows the local result count beside the clear button while searching. Group headers and the proposed
  new item are excluded. Remote lists omit the count. The loading row uses the compact inline dots.
- **Toggle** follows the selected corner shape on both the track and thumb. The default switch remains round.

- **Plural forms (Utilities):** the i18n config now sets custom `pluralRules`
  (`app/i18n/plural-rules.ts`), which changes the form `$t(key, n)` picks. Czech three-form messages are
  `1 | 2–4 | 0 and 5+`, and a fraction takes the second form ("2,5 hodiny"); English is `singular | plural`, and a
  three-form English message picks its second form for every count but 1. A two-form message is singular | plural in
  both. A three-form message with count 0 no longer picks its first form (vue-i18n's default): in Czech it picks the
  last form. Apps with `zero | one | many` messages must reorder them or handle 0 separately.
- **Table column selection opens in a right-side drawer** (like the Pivot configuration) instead of a dialog: a
  header with the unsaved-change count and Close, the available and selected column lists side by side (tabs below
  560px), and Reset / Cancel / Apply in the footer. Changes still wait for Apply; Escape, Cancel and a press outside
  drop them, `/` focuses the search and Ctrl/⌘+Enter applies. Configure it with the new
  `columnSelectionDrawerProps`. `columnSelectionDialogProps` is deprecated: only its `title`, `persistent`,
  `noTransition`, `ignoreClickOutside` and `beforeHideFnc` still apply; `columnSelectionDrawerProps.title` wins
  over its `title`. Opening puts the focus in the search, closing from inside gives it back to the trigger. Tests
  that found the dialog use `[data-slot="column-selection-drawer"]`.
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
- **PageDrawer:** without a `width` it uses the configured `pageDrawer.props.width` (280 by default); it was always
  400. Set the width in the config to keep the wider drawer.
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

- Local filters (Table, List and `useFiltering` data): `LIKE` and `NOT_LIKE` match `%` and `_` as patterns (`\` escapes
  them), and text of any script is compared, not only Latin letters and digits. A filter made of punctuation alone
  matches that punctuation instead of every row.
- Local sorting: rows without a value (`null`, `undefined`, an empty text) come last in both directions.
- Table: saved filters replace the default ones as a whole. A default filter the user removed or changed no longer comes
  back or joins the saved one after a reload; default filters the user cannot remove stay.
- Table: a default sort the user cleared stays cleared after a reload. The saved column has `sort: null` then.
- Table: a `loadData.fnc` result without `totalRows` no longer ends the table at the first page. The next page stays
  available until a page comes back short, the total shows as `50+`, and a total sent only with the first page is kept
  until the query changes.
- Table: Ctrl/⌘+D clears the filters of one table: the one with the focus, else the last mounted one that is shown and
  has filters. It cleared every table at once, and took the browser's shortcut when there was nothing to clear.
- Pivot: a change taken back while its transform runs no longer shows the result of the change.
- TreeDms: `dropZoneConfig.enabled: false` turns the drop zone off. A dropped folder that contains a folder of the same
  name keeps its structure, and files go into their own folder when several share a name.
- TreeDms: a failed create, rename, move, delete or drop calls the new `onError` (`{ action, item, error }`), or is logged
  when there is none. They failed silently. A dropped item that fails is skipped with everything in it, and the rest goes on.
- TreeDms: `modifiers.onItemDelete` gets the `parent` its type promised (`undefined` at the root).
- Banner: it is announced (`role="alert"` for errors and warnings, otherwise `status`), closes with a named button that the
  keyboard reaches, and a click on a link or button inside no longer closes it. The dismiss icon is now inside a
  `<button data-slot="dismiss">`; check CSS and a custom `dismissClass` written for the old element.
- FileInput: files that were not added (a wrong type, more than one in a single input) are named in the field's errors and
  emitted as `filesRejected`. A removal moves the focus to the next file, then to the field. `downloadUrl` reaches the chips
  of the simple input, and a file that is not uploaded yet has no download button.
  New strings: `file.wrongType`, `file.onlyOne`.
- Table: the header checkbox selects and clears the loaded rows only. Rows selected on another page, and disabled ones,
  keep their selection (they were dropped), and the checkbox shows the state of the loaded rows. `onSelectAll` gets the
  same rows as before.
- Table: exported columns that share a label are all exported (`Name`, `Name (2)`). Only the last one was.
- Table and QueryBuilder: a column `format` that needs the row no longer breaks a filter's label or leaves it blank. When
  it throws or returns nothing without a row, the label shows the value by its data type; `filterLabelFormat` still sets
  a custom one.
- Tree: a drop between two rows or in the indent beside one goes to the nearest row. It moved the node to the root. The
  empty area below the rows is still a drop at the root.
- NumberInput: pasting a text without a digit does nothing (it set 0), a readonly or disabled field ignores a paste, and
  the on-screen keyboard has a decimal separator unless `fractionDigits` is 0.
- Form: a submit before hydration no longer reloads the page with the fields in the URL (`method="dialog"`).
- Form: content can hold a submit until its work is done, through `formBeforeSubmitKey`. ExtendedUI's Wysiwyg uses it to
  wait for uploading images; the submit button is busy meanwhile and a failure shows in the form's errors.
  Ctrl+E ends the wait too, also without edit controls.
- Table: a default layout that holds only a search opens with it.
- Pivot: in a browser without native `Temporal`, large data groups dates on the main thread instead of failing.
- List highlights the first enabled result on a new search and ignores hover events from rows moving under a stationary pointer.
- Stacked buttons have even vertical padding. Filled Selectors separate the search from the field when attached.
- Table column selection in a Dialog: Escape closes only the drawer, `/` and Ctrl/⌘+Enter work, Tab in its
  lists no longer closes the Dialog and Ctrl/⌘+Enter no longer submits the Form around the table. The drawer
  stacks above the Dialog, and a tooltip, toast or unrelated menu no longer blocks its shortcuts: only a menu or
  dialog opened above it does. One Escape closes it once (`beforeHideFnc` runs once), and the configured `width`
  follows `columnSelectionDrawerProps` changes. Below 560px its tabs follow the tabs pattern (arrow keys, Home /
  End, linked panels).
- Focusing an input in a drawer that sits in a Dialog no longer closes the Dialog; only the overlays opened above
  the drawer close. Drawers decide "a menu is open above me" from the layer stack, so a press outside a drawer in a
  Dialog closes it.
- Escape or Enter while composing text (IME) no longer closes or applies the Pivot configuration.

- List: Tab in a List inside a Dialog moves the focus instead of closing the Dialog. In a Menu it still closes the
  Menu, also when that Menu is inside a Dialog.
- List: a failed `loadData.fnc` call no longer looks like an empty result. Every failure (first page, next page,
  `refresh({ reloadData: true })`, remote search) is caught, emitted as the new `error:load` event and shown with
  Retry: in place of "No data" when there are no rows, below the rows when there are (a failed next page keeps the
  loaded rows and stops asking for more until Retry). The message is announced (`role="alert"`). Replace it with the
  `load-error` slot (`{ error, retry }`) and style it with `ui.loadError` (`data-slot="load-error"`, `data-inline`
  below rows). A failed remote search now emits `error:load` instead of `error:search`; `error:search` and the
  `search-error` slot are for a failing `searchConfig.fnc` only. New strings: `list.loadError`,
  `list.loadMoreError`, `list.retry`. Only a failed next page says that more items could not be loaded; a failed
  refresh or remote search that keeps the rows says the items could not be loaded.
- List: `selectionConfig.emptyValue` is applied: a selection that becomes empty (clearing a single selection,
  unselecting the last item of a multi selection) is set to `emptyValue` instead of `undefined` / `[]`, and a
  selection equal to `emptyValue` counts as empty everywhere (the rows' selected state, the next pick, the model
  built): with `emptyValue: 0`, the row keyed `0` is not shown selected after clearing, and an array `emptyValue`
  is not extended by the next pick. Without `emptyValue` nothing changes.
- List: with `addConfig.enabled` and the selection off, choosing the new-item row adds the item (`add:item`, kept in
  `addedItems` unless `noLocalAdd`) and clears the search. Before, it did nothing. The default new record takes the
  row's label also with a custom `itemLabel` (before, `itemLabel: 'name'` added a record without key and label).
- Selector: selected options keep their labels when the options no longer hold them (a remote search replaced
  them, `clearOptionsOnMenuHide` cleared them). Before, a multi `emitKey` Selector showed a chip's raw key.
- Selector: while an input method composes (a Japanese conversion, a dead key's accent), the search field shows the
  text but the search (filtering, `loadData`) waits until the text is committed.
- Selector: `name` submits the value to a native form: one hidden input per selected option's key (`optionKey`, also
  without `emitKey`), none when empty, as a `<select>` does. Before, it only set an attribute on the control.
- Selector: `preselectFirst` also picks when the options come after setup (the parent passes them later). It still
  picks once: not after the value is cleared, and not from options loaded for the open menu. A multi Selector now
  preselects `[first]` instead of a single value. Options the parent adds in place (`options.push(...)`) count too.
- Selector: closing the menu while an input method composes no longer keeps the composed text: the search field
  shows the search when the menu opens again.
- Pivot: Cancel after the data changed during a configuration preview asks again when the restored layout raises
  the performance warning. Before, a layout that had rendered once was restored without asking, also with much
  larger data.
- Tooltip: a press closes a hover tooltip until the pointer leaves, so it never covers the menu the press opened;
  touch never opens a hover tooltip, keyboard focus still does.
- Tooltip: with little room on the asked side (`left`, `right`), the bubble keeps its width and flips instead of
  narrowing, and it no longer flickers over its trigger; when neither side fits, it opens above or below. A hover
  bubble takes no pointer events.
- Tooltip: closing a Dialog or Menu no longer opens the tooltip of the button that opened it when the focus returns
  to it (on touch it stayed open until a tap elsewhere).
- Dialog: a dialog with `noOverlay` leaves the page's scroll unlocked, and the page reserves the scrollbar's
  gutter, so locking the scroll no longer shifts it sideways.
- Table: the `queryBuilder` prop is the initial query when neither the URL, the schema nor the state has one; the
  filter being edited keeps its own comparator in the comparator list, which keeps its logical order.
- QueryBuilder (inline): conditions at the root draw the root's brackets again, so they pair with a root-level
  group's.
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
- Menu honours `noClose` and `transitionClass`; MenuConfirmation forwards `ignoreClickOutside`,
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
  a zone) are placed on the server's day while the page hydrates, then on the browser's day. `Date` / Temporal
  values and function rules are read in the zone the code runs in, so build them the same on server and client.
- `Tree` `collapseConfig.btnProps` accepts ARIA attributes, so an `aria-label` there names the collapse button
  without a cast.
- DatePicker, DateInput and DateTimeFullInput `allowedDays` / `disabledDays` arrays accept instants (timestamps
  and date strings with a zone) in their types, not only date objects.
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
- Picker inputs, Selector and YearMonthSelector: a click on any part of the field (text, padding, icon, label) opens
  the picker and the next one closes it. A press on the padding around an open Selector closed the menu and opened it
  again, and the label did nothing or opened and closed the picker at once. A press on the padding or an icon no longer
  blurs the input, the DateTimeFullInput icon closes the picker too, and the first press anywhere in a small FileInput
  opens the file dialog. `focus()` still opens the picker.
- TimeInput: a second click on the clock icon closes the picker, like the DateInput and ColorInput icons. The
  picker did not get `ignoreClickOutside`, so the press closed it and the click opened it again.
- CurrencyInput, DateInput and the other masked inputs with the default `emptyValue` no longer emit
  `undefined` when the parent sets `null`. Both are empty, so this is no change.
- TimeInput and CurrencyInput use the shared clear button, so a `clearConfirmation` menu opens like in the other
  inputs.
- Pivot:
  - the worker filters app number types (`dataTypeExtend.numberDataTypes`) by value, like the main thread
    (`in [15]` also kept `1.5`);
  - while hydrating in another zone, `Date` and Temporal values keep their own calendar day in date groups, and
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

- With `showCopyBtn`, the Table has one copy button that moves to the hovered cell, instead of a hidden one in every
  cell. Tests that look for `.copy-btn` in a cell have to hover it first.
- Mounted rows only re-render when their own data changes. Previously every virtual scroll
  update, and every re-render of the Table, re-rendered all mounted rows (forwarded dynamic
  slots). Scrolling ~10 rows went from 1,334 row renders to 10.
- Plain cells no longer mount a component each: a row mounts 8 components instead of 19.
- Resizing a table with fixed-width columns no longer re-renders its rows.
- Combined with the cached `Intl` formatters in `@gentl/utilities`, jumping to a new part of
  a large table went from 122-189ms to ~80ms and a one-row scroll step from 24-27ms to
  7-13ms (development build, 1,000 rows).
