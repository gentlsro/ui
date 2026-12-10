---
title: Icons
description: Icon classes, the IconRenderer component, and where the icon data comes from.
navigation: true
category: libraries
order: 3
---

# Icons

An icon has a name `<collection>:<name>`, for example `lucide:check`. You can use any collection from
[Iconify](https://icon-sets.iconify.design/). The `custom` collection is the SVG files in the app's
`client/assets/icons`. Write a name in one of these forms:

| Form                  | Example            |
| --------------------- | ------------------ |
| Class, colon          | `i-lucide:check`   |
| Class, dash           | `i-lucide-check`   |
| Plain name            | `lucide:check`     |

There are two ways to show an icon. Use a class when the name is fixed. Use `IconRenderer` when the name is only
known at runtime.

## A fixed icon: write the class

```vue
<span class="i-lucide:check" />
```

When the app builds, the UI layer finds each icon class in the client sources of the app and of its layers. It puts
each icon into the stylesheet as a content-hashed SVG under `/_icons`. These icons need no request at runtime.

- Write the whole class literally. The build does not see a name that you assemble at runtime, such as
  ``:class="`i-${name}`"``. Then no CSS exists for it and nothing shows. Use `IconRenderer` for that case.
- The build does not scan the `server/`, `tests/`, `test/`, `scripts/`, `tooling/` and `docs/` folders at a layer's
  root, or `*.spec.*` and `*.test.*` files.
- An icon class takes no variant. `hover:i-lucide:x` does nothing. To change the icon, change the class.

## A dynamic icon: IconRenderer

`IconRenderer` shows any icon name, including one that is only known at runtime:

```vue
<script setup lang="ts" vapor>
const props = defineProps<{ status: { icon: string } }>()
</script>

<template>
  <IconRenderer :name="props.status.icon" />
</template>
```

The `icon` props of `Btn`, `Chip`, `Stepper` and the `IconInput` picker all use `IconRenderer`. So you can give these
props any name:

```vue
<Btn :icon="row.iconName" label="Open" />
```

`IconRenderer` accepts every form in the table above. If the name is also built into the stylesheet (because a
source writes the class), `IconRenderer` uses that SVG. If not, it loads the icon from the server:

1. It calls `/api/runtime-icon?name=<collection>:<name>`. The server reads the icon from the app's server bundle. If
   the bundle does not have the collection, the server gets the icon from the public Iconify API.
2. The result goes into the SSR payload and Nuxt's data cache, so the client does not request it again.
3. If the icon does not exist, or the server cannot get it, the element stays empty. Then
   `data-icon-status` is `missing` or `unavailable`.

Do not use `<Icon>`. That is `@nuxt/icon`'s VDOM component. The UI layer uses only `@nuxt/icon`'s data endpoint.

## Size and colour

An icon is `1.2rem` square by default. A size utility replaces this, because the default sits in a low-priority
cascade layer:

```vue
<IconRenderer name="lucide:bell" class="size-6 text-primary" />
```

A single-colour icon (its SVG uses `currentColor`) is drawn as a mask in the text colour, so `text-*` colours it. A
multi-colour icon, such as a flag, is drawn as a background image and keeps its own colours.
`data-icon-mode` is `mask` or `background`.

## Where the runtime data comes from

The app's `icon` options in `nuxt.config` control this (from `@nuxt/icon`):

```ts
export default defineNuxtConfig({
  icon: {
    // Collections served from the app's own server bundle (offline, no external calls).
    serverBundle: { collections: ['lucide', 'solar'] },
    // An app-specific SVG folder.
    customCollections: [{ prefix: 'my-app', dir: './app/assets/icons' }],
  },
})
```

- A collection in `serverBundle` is served by the app's own server. Add the collections that the app shows often.
- Any other collection comes from the public Iconify API (`@nuxt/icon`'s `fallbackToApi`, on by default). This lets
  users pick an icon from any pack. If you set `fallbackToApi: false`, only the bundled and custom collections work at
  runtime.
- The `custom` collection (`client/assets/icons`) is only built from classes. To show those icons with
  `IconRenderer` by a name known only at runtime, also register the folder in `icon.customCollections`.
- The build reads icon data from `@iconify/json`, which includes all collections.
