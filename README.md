# UI

Nuxt layer with shared visual components, styles, and UI composition utilities.

## Install from npm

```sh
bun add @gentl/nuxt-ui@next
```

```ts
export default defineNuxtConfig({
  extends: ['@gentl/nuxt-ui'],
})
```

The package brings Utilities (`@gentl/nuxt-utilities`) and every dependency of both layers. The app lists:

- `nuxt`, `vue` and, on Nuxt 5, `nitro` 3. While Vue 3.6 is a release candidate, also pin `vue` and each `@vue/*`
  runtime and compiler package to one version in `overrides`.
- The packages its own code imports, such as `zod`, at the version this layer depends on.
- With Bun's isolated installs, `@iconify-json/<collection>` for icons loaded at runtime. The development server
  looks for them from the app.

Extend only the top layer: `@gentl/nuxt-extended-ui` brings UI, and UI brings Utilities. Remove the layers' submodules
and Git pins from the app at the same time, since a package and a checkout of the same layer would both load.

On Nuxt 5, set `experimental: { parallelBuild: false }`. Parallel client and server builds can fail in `@nuxt/fonts`
while its cache is empty, for example in Docker.

### Languages

The layers register `@nuxtjs/i18n` and bring English (`en-US`) and Czech (`cs-CZ`) texts, so the app needs no i18n
setup. Its own files are merged with the layers' by locale code, and the app's text wins for a key both define:

```ts
export default defineNuxtConfig({
  extends: ['@gentl/nuxt-ui'],
  i18n: {
    locales: [
      // Files in the app's `i18n/locales`
      { code: 'en-US', language: 'en-US', file: 'en-US.json' },
      { code: 'cs-CZ', language: 'cs-CZ', file: 'cs-CZ.json' },
    ],
  },
})
```

- Use the codes `en-US` and `cs-CZ`. `en` or `cs` would be separate languages, where the layers' texts are in English.
- Repeat `language` for each locale the app lists. Without it the layers' value is lost, and `useLocaleHead` leaves
  that locale out of its SEO links.
- In any other language the layers' texts fall back to English until the app translates their keys.
- `bundle: { onlyLocales: ['en-US'] }` leaves the other languages out.
- UI sets `strategy: 'prefix_and_default'` and detects the browser's language, which takes precedence over
  `defaultLocale`. Set `strategy` or `detectBrowserLanguage: false` in the app to change that.

## Install from a checkout

With sibling checkouts in `libs/UI` and `libs/Utilities`, add `extends: ['./libs/UI']`
to the host's Nuxt config. Install the dependencies listed in UI's manifest in the
host alongside Vue and Vue Router. These include the packages needed by Utilities.
Use Nuxt 4.7 with Nitro 2 or Nuxt 5 with Nitro 3. The icon module selects the
matching runtime during setup. Run `bunx nuxt prepare` after changing layers.
Nuxt 4.7 hosts that relied on inherited version 5 defaults should review the
[runtime migration notes](docs/en-US/migration-3.0.md#runtime).

For static icons outside the included collections, install the corresponding
`@iconify-json/<collection>`. See [icons](docs/en-US/icons.md) for runtime data and
server bundle configuration.

## Form validation

Start with the [Zod form](recipes/validated-form.vue) or the
[ArkType address form](recipes/ark-form.vue). Both use the same synchronous API.

```sh
bun run catalog useValidation
bun run catalog ValidationOptions SchemaValidation ExtendedError ValidationPath
bun run catalog --recipe ui/validated-form --code
bun run catalog --recipe ui/ark-form --code
```

- Register `useValidation({ schema, state })` in the component that owns the
  fields. It accepts a Zod 4 or ArkType schema, or a ref/computed holding one.
  State and field paths describe the input before defaults and transforms.
- Use a reactive object, ref or getter for the whole model. In a direct
  record, refs can be nested and top-level fields can use zero-argument
  getters, including coercions. A whole-model getter should return the
  actual values, for example `state: () => ({ name: name.value })`.
- For fields accepting arbitrary input (`unknown`, Zod preprocessors,
  custom predicates or a union accepting callbacks), use a computed ref,
  for example `state: { code: computed(() => raw.value.trim()) }`.
  A function declared as the field type stays callable. To pass a function
  as data to a coercing schema, return the whole record from a getter.
- A schema ref can be `undefined` to suspend that owner. Inputs follow the
  nearest active owner of their scope. Submitting reveals currently mounted
  owners. Owners added later stay hidden until the next submit unless
  registered with `immediate: true`.
- Bind `validation-path="name"` or a nested path such as `address.city`.
  Each input reads the nearest owner for its scope. Give independent forms
  different scopes and bind the same scope on each field, for example
  `:validation-path="{ scope: 'billing', path: 'name' }"`.
- Submitting validates every owner in the scope. `validate()` returns
  `{ isValid, errors }` with structured issues including `$path` and `$message`.
  `validation.validate()` returns the same shape with message strings.
  A parent can use `useValidation({ scope })` (without `schema`) to submit its children.
- `validation.getMeta('name')` reads local errors. Use `{ local: false }` for
  all owners in the scope or `{ includeChildren: true }` for nested fields.
  Ancestors are included by default. `validation.getMeta()` reads all local
  paths. Use `validation.getMeta(undefined, { local: false })` for the
  entire scope. Scalar models also support `validation.getMeta('')`.
  ChipInput, FileInput and FileInputSimple include individual item errors
  when bound to an array path, such as `files.0.name` for `validation-path="files"`.
- Omit `required` to infer the marker from the schema. An explicit Boolean
  changes only the marker. Zod inference checks whether the key may be
  absent. Preprocessors use their target schema. Override the marker if
  preprocessing supplies a missing value or a cross-field rule changes
  what is required. Server messages passed as `errors` appear immediately.
- Call `validate()` in the submit handler. Check `isValid` before saving.
  Errors follow subsequent edits. `reset()` hides them and leaves model values
  and focus history intact. A throwing transform propagates the exception
  on every read until a dependency changes. Use schema validation issues
  for ordinary invalid input.
- `Form` focuses the first available invalid control after a synchronous
  submit handler. `Selector` may open its list. `FileInput` and
  `FileInputSimple` focus the visible field. Enter or Space opens the picker.
- These three controls expose `focus()`, `blur()`, `clear()`, `isTouched()`
  and `getInputElement()`. The element is the visible control. File fields
  have no text selection method. Their model is an array even in single-file
  mode, and `clear()` replaces it with an empty array.
- `isTouched()` records editable focus or file interaction until unmount.
  A field can be touched before validation errors are visible.

## Editable input contract

`TextInput`, `TextArea`, `SearchInput`, `NumberInput`, `CurrencyInput`,
`DurationInput`, `DateInput`, `TimeInput`, `DateTimeFullInput`, `ColorInput`,
`IconInput` and `ChipInput` share the [input contract](app/components/Inputs/types/input-contract.type.ts).
Keep each field's existing `v-model` value type. For example, durations use
milliseconds and chips use an array.

- Listen for `focus`, `blur` (a `FocusEvent`) and `clear`. ChipInput commits
  its draft before emitting `blur`.
- Use `#label` with a `label` prop, `#hint` for custom help, and `#prepend`
  or `#append` for actions. Both action slots receive `focus` and `clear`.
- A template ref exposes `focus()`, `blur()`, `select()`, `clear()`,
  `getInputElement()` and `isTouched()`. Call `clear(true)` to request focus
  after clearing. Use `clear(false)` when a slot button should keep focus.
  Prefer these methods to querying the component's DOM.

SearchInput defaults to `name="_search"` and `clearable`. Supply your own
name and turn off the built-in clear button when providing a custom action.

```vue
<SearchInput v-model="query" name="city" :clearable="false">
  <template #append="{ clear }">
    <Btn label="Reset" @click="clear(true)" />
  </template>
</SearchInput>
```

## List search

Local search updates the rows in Vue's next render. When driving the query from
a parent, use `await nextTick()` before reading the new rows. For remote search,
set `loadData.onSearch` to a delay in milliseconds to debounce requests.

Set `searchConfig.minChars` to delay filtering until the trimmed query is long
enough. Below that threshold, a local List shows all rows and a remote List
with `loadData.onSearch` cancels pending requests and shows the minimum-length
hint. Use `searchConfig.syncWithLoad` to keep the previous results visible
while a new query loads. The add action waits for the matching results.

List and Tree reuse the search index for equivalent options. Keep formatter
and normalizer functions stable when rendering large collections.

## Extending config

Create `app/ui-config.ts` and export a default via `extendUIConfig`.
Nuxt applies the host's values first, then fills missing values from each
layer in priority order. Plain objects inherit nested fields. Arrays (including
`merge`) and callbacks replace the lower-priority value. Supply arrays and
objects directly. UI creates Vue default factories for each component instance.
Callback defaults such as `list.props.itemLabel` receive the same arguments
as callbacks passed directly to the component.

```ts
export default extendUIConfig({
  button: {
    props: {
      size: 'sm',
      ui: { base: 'rounded-full', label: 'font-semibold' },
    },
  },
  breadcrumbs: {
    home: {
      path: () => '/',
    },
  },
})
```

At runtime, `getComponentMergedProps` combines only the props named in
`merge`. For plain objects, instance fields replace configured fields one
level deep. A button with `ui: { label: 'italic' }` keeps the configured
`base`. Arrays and callbacks replace the whole value. An omitted or
`undefined` prop or field inherits its default. An explicit `null` replaces
the default where the prop allows it. Keep the existing `merge` list unless you
own the component.

### Registering a component in another layer

In the layer's `app/ui-config.ts`, augment the registry with the public props
type. The helper checks component names, props, theme slots and merge keys.
Use a unique name. Built-in components already have a schema.

```ts
import type { RatingProps } from './types/rating-props'

declare module '#layers/ui/app/types/ui-config.type' {
  interface UIComponentRegistry {
    rating: RatingProps
  }
}

export default extendUIConfig({
  rating: { props: { max: 5, ui: { star: 'text-amber-500' } }, merge: ['ui'] },
})
```

In the component, spread `...getComponentProps('rating')` into `withDefaults`
and read `computed(() => getComponentMergedProps('rating', props).ui)` for the
merged slots. Run `nuxt prepare` after adding the layer's config file.

## Copying the layer into a project

The layer's `tsconfig.json` only references files in `.nuxt/`, which exist after
`nuxt prepare` has run inside the layer's own directory. A copy of the source that
was never prepared makes editors report missing projects.

- **Under `packages/` or `libs/` of the host:** nothing to do. The layer prepares
  itself the first time the host starts, as long as it has a `package.json` and no
  `.nuxt` directory yet.
- **Anywhere else (for example `vendor/ui`):** run `nuxt prepare` inside the copied
  directory, with the layer's dependencies installed. Or delete the copied
  `tsconfig.json` and add the layer's `app/**/*` to the host's own TypeScript
  `include`, so its files still belong to a project.

Using the layer through `extends` from a package or a Git source is not affected.
