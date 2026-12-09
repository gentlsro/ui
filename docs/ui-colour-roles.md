# UI colour roles

_Copied from gentl-solid (`docs/ui-colour-roles.md`). In this layer the tokens are in `app/css/tailwind.css` (`@theme static`, the scope overrides in `app/css/theme.css`); the brand and status base colours keep gentl's values (the `uiTheme.colors` option of the `tailwind` module)._

`@gentl/ui` paints each UI role with one token. The tokens live in `packages/ui/src/theme.css` (`@theme`, light and
dark values through `light-dark()`); use the token for the role and never a raw palette class (`bg-zinc-700`,
`text-sky-500`, a hex) in a component. The audit behind this page (2026-11-30) found one accent painted in four blues
in dark mode, 14 spellings of focus, a lime/red Toggle and three grey families; jk chose the options below.

## Decisions (jk, 2026-11-30)

- **Accent, option A.** `primary` (#075985 in both schemes) is a fill under `on-primary` text. Everything drawn on
  the surface uses `primary-ink` (#075985 light, #60a5fa dark). Rejected: one mid blue for dark fills (#0369a1, the
  info blue) and one light blue everywhere (dark solid buttons with dark text).
- **Toggle:** the accent when on, grey (`subtle`) when off and indeterminate. Green/red stays available through
  `colors={{ checked: 'positive', unchecked: 'negative' }}`. gentl's lime (#95cd41, 1.89:1 on white) is gone
  everywhere: Checkmark, the positive Checkbox and the Copied state use `positive` / `positive-ink`.
- **`secondary` is the brand magenta** (#b6006b) in every component. For grey use `neutral`: the Notification
  `neutral` type is the former grey `secondary`, the Checkbox `neutral` preset is grey, and Badge `neutral` is the
  light `selected` tint with ink text (the slate-500 Badge fill is gone).
- **Greys are neutral** (pure grey): ink #171717 / #f5f5f5, hover #f5f5f5, surface-alt #fafafa. `selected`
  (#e2e8f0 / #1e293b) keeps a hint of the accent.

## Roles

| Role                                                                                            | Token                                                                                | Light / dark                        |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------- |
| Accent fill under text (solid Button, Badge, active Tab, picked day or month, pill ButtonGroup) | `bg-primary text-on-primary`, `hover:bg-primary-hover`                               | #075985 / #075985                   |
| Accent drawn on the surface (text, links, icons, strokes, progress, drop and resize lines)      | `primary-ink`                                                                        | #075985 / #60a5fa                   |
| Checked control (Checkbox, Radio, Toggle on, Range)                                             | `primary-ink`, its mark `on-primary-ink`                                             | #075985 + white / #60a5fa + #171717 |
| Focus indicator                                                                                 | `focus-ring` (outside) / `focus-ring-inset` (grids, lists)                           | 2px solid `--color-focus`           |
| Secondary brand                                                                                 | `secondary` (fill), `secondary-ink` (on the surface)                                 | #b6006b / #b6006b, #f472b6          |
| Neutral grey control                                                                            | `neutral` (fill under white), `neutral-ink`                                          | #404040; ink #404040 / #d4d4d4      |
| Input boundary (Field box, OTP slot)                                                            | `field-border`                                                                       | #737373 (4.7:1 / 4.4:1)             |
| Success / warning / info / error                                                                | `positive` … fill, `positive-ink` … on the surface; danger fills use `danger-strong` | see `theme.css`                     |
| Dimmed page behind a modal                                                                      | `scrim`                                                                              | rgb(10 10 10 / 0.5)                 |

A framed composite (List, Tree) shows focus inside it as its 1px border turning `primary-ink`, not a second ring
outside the border; its focused row carries the indicator itself (jk, 2026-11-30).

Info (`info`, `info-ink`) is for status surfaces (Banner, Badge, Notification, the field hint), not a second accent.

A new token that is an alias (`--color-focus: var(--color-primary-ink)`) resolves where it is declared, so it is also
declared under `:where([data-theme-scope])`; otherwise a ThemeScope subtree keeps the root colour.

## Not changed yet

The audit also proposed changes that need before/after shots first, because the critic showed they gain little or
lower contrast: hover fills (dark `hover` is 1.14:1 on black), `line-soft` and the border weights (`line/50`, `/60`,
`/70`), the muted / subtle / faint text levels, `danger-ink` for field labels (the parity doc disagrees with itself,
lines 266 and 497), and moving the help / restore presets off the info blue.
