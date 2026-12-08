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
  <div flex="~ col gap-y-3">
    <!-- Theme colors -->
    <div flex="~ col gap-y-px wrap">
      <div text="caption">
        {{ $t('color.theme') }}
      </div>

      <div flex="~ justify-between">
        <div grid="~ flow-col gap-x-px">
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

        <div grid="~ flow-col gap-x-px">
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
    <div flex="~ col">
      <div
        w="full"
        text="caption"
      >
        {{ $t('color.standard') }}
      </div>

      <div grid="~ gap-x-px flow-col">
        <div
          v-for="(columnColors, colorKey) in standardColorsByColumn"
          :key="colorKey"
          grid="~ gap-y-px"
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
        flex="~ gap-2 items-center"
      >
        <div class="i-ic:sharp-opacity self-center color-ca m-l-1" />

        <RangeInput
          v-model.number="opacity"
          :step="5"
          h="10"
          grow
        />

        <NumberInput
          v-model="opacity"
          size="sm"
          :min="0"
          :max="100"
          :step="5"
          w="!20"
        />
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.color-block {
  @apply h-6 w-6 hover:shadow-consistent shadow-ca hover:z-1 cursor-pointer;

  &.is-selected {
    @apply outline outline-1 outlined-solid outline-offset-1 z-1;
  }
}

.color-block--auto {
  @apply p-x-2 !w-fit border-1 border-ca text-center leading-none flex flex-center;
}

.color-block--eyedropper {
  @apply flex flex-center;
}
</style>
