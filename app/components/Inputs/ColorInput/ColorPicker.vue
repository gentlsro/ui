<script setup lang="ts" vapor>
import type { CSSProperties } from 'vue'

// Types
import type { IColorPickerProps } from './types/color-picker-props.type'

// Functions
import { colors, useColors } from '../../../composables/useColors'

// Constants
import { GENERIC_COLORS, THEME_COLORS } from './constants/brand-colors'

const props = defineProps<IColorPickerProps>()
const emits = defineEmits<{
  (e: 'update:opacity', value: number | undefined): void
  (e: 'update:color', value: string | undefined): void
}>()

// Utils
const { getColor, hexToRgb, rgbaToHex, isRgba, isHex } = useColors()

// Layout
const model = defineModel<string>()
const { isSupported, open: openEyeDropper, sRGBHex } = useEyeDropper()
const isMounted = ref(false)
const disallowedColors = computed(() => new Set(props.disallowedColors?.map(color => color.toLowerCase())))

// Keep the browser-only capability out of the initial hydration tree.
onMounted(() => isMounted.value = true)

const themeColors = computed(() => {
  const hasWhite = !disallowedColors.value.has('white')
  const hasBlack = !disallowedColors.value.has('black')
  const hasTransparent = !disallowedColors.value.has('transparent')

  return [
    ...(hasTransparent
      ? [{
          tw: 'transparent',
          style: {
            backgroundImage: `
              linear-gradient(45deg, #ccc 25%, transparent 25%),
              linear-gradient(-45deg, #ccc 25%, transparent 25%),
              linear-gradient(45deg, transparent 75%, #ccc 75%),
              linear-gradient(-45deg, transparent 75%, #ccc 75%)
            `,
            backgroundSize: '8px 8px',
            backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0px',
          },
        }]
      : []),
    ...(hasWhite ? [{ tw: 'white', hex: '#FFFFFF', rgba: 'rgba(255, 255, 255, 1)', style: { border: '1px solid #000' } }] : []),
    ...(hasBlack ? [{ tw: 'black', hex: '#000000', rgba: 'rgba(0, 0, 0, 1)' }] : []),
    ...THEME_COLORS.filter(color => !disallowedColors.value.has(color)).map(color => ({
      tw: color,
      hex: getColor(color, undefined, true),
      rgba: hexToRgb(getColor(color, undefined, true)),
    })),
  ] as { style?: CSSProperties, tw: string, hex: string, rgba: string }[]
})

const colorSelected = computed(() => {
  if (!model.value) {
    return undefined
  }

  const _isHex = isHex(model.value)

  if (_isHex) {
    return model.value
  }

  const _isRgba = isRgba(model.value)

  if (_isRgba) {
    return rgbaToHex(model.value)
  }

  return getColor(model.value.replace(/-/g, '.'), undefined, true)
})

const SHOWN_SHADES = new Set(['100', '300', '500', '700', '900'])

const standardColorsByColumn = computed(() => {
  const _colors = pick(colors, GENERIC_COLORS)

  return Object.entries(_colors).reduce((agg, [key, value]) => {
    // Every other shade from 100 to 900 (100, 300, 500, 700, 900)
    const colors = Object.entries(value as Record<string, string>)
      .filter(([shade]) => SHOWN_SHADES.has(shade))
      .map(([shade, hex]) => {
        const tw = `${key.toLowerCase()}-${shade}`
        const rgba = hexToRgb(hex)

        return { tw, hex, rgba }
      })
      .filter(color => !disallowedColors.value.has(color.tw))

    agg[key] = colors

    return agg
  }, {} as Record<string, Array<{ tw: string, hex: string, rgba: string }>>)
})

// The channels with or without spaces, as `isRgba` accepts both
const RGBA_CHANNELS = /^rgba\(([^,]+),([^,]+),([^,]+),\s*([\d.]+)\s*\)$/i

const opacity = computed({
  get() {
    const alpha = Number.parseFloat(model.value?.match(RGBA_CHANNELS)?.[4] ?? '')

    return Number.isFinite(alpha) ? Math.round(alpha * 100) : undefined
  },
  set(val) {
    const channels = model.value?.match(RGBA_CHANNELS)

    if (channels) {
      const [, r, g, b] = channels.map(channel => channel.trim())

      model.value = `rgba(${r}, ${g}, ${b}, ${(val ?? 0) / 100})`

      emits('update:opacity', val)
    }
  },
})

watch(sRGBHex, value => {
  if (value && props.rgba) {
    model.value = hexToRgb(value)
  } else {
    model.value = value
  }

  emits('update:color', model.value)
})

// Methods
function setColor(color: { tw: string, hex: string, rgba: string }) {
  const { tw, hex, rgba } = color

  // Handle transparent color
  if (tw === 'transparent') {
    model.value = 'transparent'
    emits('update:color', model.value)
    $hide()

    return
  }

  // RGBA
  if (props.rgba) {
    model.value = rgba
    emits('update:color', model.value)
    $hide()

    return
  }

  // TW
  if (props.tw) {
    model.value = tw
    emits('update:color', model.value)
    $hide()

    return
  }

  // Hex
  model.value = hex
  emits('update:color', model.value)
  $hide()
}
</script>

<template>
  <div class="flex flex-col gap-y-3">
    <!-- Theme colors -->
    <div class="flex flex-col flex-wrap gap-y-px">
      <div class="text-sm tracking-wide text-ca">
        {{ $t('color.theme') }}
      </div>

      <div class="flex justify-between">
        <div class="grid grid-flow-col gap-x-px">
          <button
            type="button"
            class="color-block color-block--auto"
            @click="model = undefined"
          >
            {{ $t('color.auto') }}
          </button>

          <button
            v-for="themeColor in themeColors"
            :key="themeColor.tw"
            type="button"
            :aria-label="themeColor.tw"
            :aria-pressed="themeColor.tw === 'transparent' ? model === 'transparent' : colorSelected?.toLowerCase() === themeColor.hex?.toLowerCase()"
            :data-color="themeColor.tw"
            :style="{ backgroundColor: themeColor.hex, ...themeColor.style }"
            class="color-block"
            :class="{ 'is-selected': colorSelected?.toLowerCase() === themeColor.hex?.toLowerCase() }"
            @click="setColor(themeColor)"
          />
        </div>

        <div class="grid grid-flow-col gap-x-px">
          <button
            v-if="isMounted && isSupported"
            type="button"
            :aria-label="`${$t('general.select')}: ${$t('color.self')}`"
            class="color-block color-block--eyedropper"
            @click="openEyeDropper()"
          >
            <div class="i-mdi:eyedropper" />
          </button>
        </div>
      </div>
    </div>

    <!-- Standard colors -->
    <div class="flex flex-col">
      <div class="w-full text-sm tracking-wide text-ca">
        {{ $t('color.standard') }}
      </div>

      <div class="grid grid-flow-col gap-x-px">
        <div
          v-for="(columnColors, colorKey) in standardColorsByColumn"
          :key="colorKey"
          class="grid gap-y-px"
        >
          <button
            v-for="columnColor in columnColors"
            :key="columnColor.tw"
            type="button"
            :aria-label="columnColor.tw"
            :aria-pressed="colorSelected === columnColor.hex"
            :data-color="columnColor.tw"
            :style="{ backgroundColor: columnColor.hex }"
            :class="{ 'is-selected': colorSelected === columnColor.hex }"
            class="color-block"
            @click="setColor(columnColor)"
          />
        </div>
      </div>

      <!-- Opacity -->
      <div
        v-if="typeof opacity === 'number' && rgba"
        class="flex items-center gap-2"
      >
        <div class="i-ic:sharp-opacity self-center text-ca ml-1" />

        <RangeInput
          v-model.number="opacity"
          :step="5"
          class="h-10 grow"
        />

        <NumberInput
          v-model="opacity"
          size="sm"
          :min="0"
          :max="100"
          :step="5"
          class="!w-20"
        />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.color-block {
  width: 1.5rem;
  height: 1.5rem;
  cursor: pointer;

  &:hover {
    z-index: 1;
    box-shadow: 0 0 12px 8px light-dark(rgb(212 212 212 / 0.5), rgb(64 64 64 / 0.3));
  }

  &.is-selected {
    z-index: 1;
    outline: 1px solid;
    outline-offset: 1px;
  }
}

.color-block--auto {
  display: flex;
  align-items: center;
  justify-content: center;
  width: fit-content !important;
  padding-inline: 0.5rem;
  border: 1px solid light-dark(rgb(var(--color-border-rgb, 212 212 212)), rgb(var(--color-border-rgb, 82 82 82)));
  text-align: center;
  line-height: 1;
}

.color-block--eyedropper {
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
