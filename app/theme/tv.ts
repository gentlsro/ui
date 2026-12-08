import { extendTailwindMerge } from 'tailwind-merge'
import { createTV } from 'tailwind-variants/lite'

/**
 * The class merge: a later class replaces an earlier one it conflicts with (`px-2` + `px-4` → `px-4`). It knows
 * Tailwind's own scales; a token of `app/css/theme.css` that is not a colour has to be listed here, or it is kept
 * beside the class that should replace it. Write Tailwind 4 spellings in themes: the merge does not know UnoCSS-only
 * ones (`p-x-2`, `color-red`), so it would keep both. tailwind-variants' lite build with tailwind-merge is half the
 * size of its full build (gentl-solid's `tv.ts`, which this mirrors)
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      // `rounded-custom`: `--radius-custom`
      radius: ['custom'],
    },
  },
})

/**
 * `tv` for component themes: slots, variants and the merge that lets a passed class replace the default it conflicts
 * with (`:ui="{ box: 'size-6' }"` drops the box's `size-[18px]`)
 */
export const tv = createTV({ twMerge })

/** Joins classes with the same merge, for an element without a theme (`cn('flex gap-1', props.class)`) */
export const cn = twMerge
