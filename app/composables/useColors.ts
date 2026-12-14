import type { CSSProperties } from 'vue'

// Constants
import rawColors from '../constants/colors.json'

const OKLCH_RE = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/i

/**
 * `oklch(L% C H)` as `#rrggbb`. Wind4 declares its palette in OKLCH; the colour helpers here, the ColorPicker and the
 * values they write work in hex and rgba, so the palette is converted once on load
 */
export function oklchToHex(value: string) {
  const match = value.match(OKLCH_RE)

  if (!match) {
    return value
  }

  const l = Number(match[1]) / (match[2] ? 100 : 1)
  const c = Number(match[3])
  const h = Number(match[4]) * Math.PI / 180
  const a = c * Math.cos(h)
  const b = c * Math.sin(h)

  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s_ = (l - 0.0894841775 * a - 1.2914855480 * b) ** 3

  const linear = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.7076147010 * s_,
  ]

  return `#${linear
    .map(x => x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)
    .map(x => Math.round(Math.min(Math.max(x, 0), 1) * 255).toString(16).padStart(2, '0'))
    .join('')}`
}

type IPalette = Record<string, string | Record<string, string>>

function toHexPalette(obj: Record<string, unknown>): IPalette {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [
    k,
    v && typeof v === 'object' ? toHexPalette(v as Record<string, unknown>) : typeof v === 'string' ? oklchToHex(v) : v,
  ])) as IPalette
}

/** The theme palette (`colors.json`, written by the `tailwind` module) with every colour in hex */
export const colors = toHexPalette(rawColors as Record<string, unknown>)

function addColorsToMap(obj: Record<string, unknown>, path: string[], map: Map<string, string>) {
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      addColorsToMap(v as Record<string, unknown>, [...path, k], map)
    } else if (typeof v === 'string' && !map.has(v)) {
      map.set(v, [...path, k].join('-'))
    }
  }
}

let paletteHexToTwName: Map<string, string> | undefined

function getPaletteHexToTwName() {
  if (!paletteHexToTwName) {
    paletteHexToTwName = new Map()
    addColorsToMap(colors, [], paletteHexToTwName)
  }

  return paletteHexToTwName
}

addColorsToMap(colors as Record<string, unknown>, [], getPaletteHexToTwName())

export function useColors() {
  function getColorPreviewStyle(color?: string | null): CSSProperties {
    if (color) {
      return { backgroundColor: color }
    }

    // (a theme-toned checkerboard: a light one glares on a dark surface)
    const a = 'light-dark(#ffffff, #1b1f28)'
    const b = 'light-dark(#e5e9ef, #2a303c)'

    return {
      backgroundColor: a,
      backgroundImage: `conic-gradient(${b} 25%, ${a} 0 50%, ${b} 0 75%, ${a} 0)`,
      backgroundSize: '12px 12px',
    }
  }

  /**
   * Black or white, whichever reads on `color` (a hex or `rgb()`/`rgba()` string): black when its WCAG relative
   * luminance is above 0.5. An unparsable color comes back unchanged.
   */
  function invertColor(color: string) {
    const channels = parseRgbChannels(color)

    if (!channels) {
      return color
    }

    const [r, g, b] = channels.map(channel => {
      const srgb = channel / 255

      return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
    }) as [number, number, number]

    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5 ? '#000000' : '#ffffff'
  }

  function parseRgbChannels(color: string): number[] | undefined {
    const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(color)

    if (rgb) {
      return rgb.slice(1, 4).map(channel => Math.min(255, Math.round(Number(channel))))
    }

    const hex = /^#?((?:[0-9a-f]{3}){1,2})$/i.exec(color)?.[1]

    if (!hex) {
      return undefined
    }

    const full = hex.length === 3 ? hex.replace(/./g, '$&$&') : hex

    return [0, 2, 4].map(start => Number.parseInt(full.slice(start, start + 2), 16))
  }

  function isHex(color: string) {
    return /^#(?:[0-9a-f]{3}){1,2}$/i.test(color)
  }

  function isRgba(color: string) {
    return /^rgba?\(\d+,\s*\d+,\s*\d+(?:,\s*\d+(?:\.\d+)?)?\)$/.test(color)
  }

  /**
   * Converts rgba color to hex
   */
  function rgbaToHex(rgba: string, includeAlpha = false) {
    const [r = 0, g = 0, b = 0, a = 1] = rgba.match(/\d+(\.\d+)?/g)!.map((num, index) => index === 3
      ? Number.parseFloat(num)
      : Number(num))

    const hexR = r.toString(16).padStart(2, '0')
    const hexG = g.toString(16).padStart(2, '0')
    const hexB = b.toString(16).padStart(2, '0')
    const hexA = Math.round(a * 255).toString(16).padStart(2, '0')

    return includeAlpha
      ? `#${hexR}${hexG}${hexB}${hexA}`
      : `#${hexR}${hexG}${hexB}`
  }

  /**
   * Convert hex color to rgba
   */
  function hexToRgb(hex = '', alpha?: number) {
    hex = hex.replace('#', '')

    const r = Number.parseInt(hex.substring(0, 2), 16)
    const g = Number.parseInt(hex.substring(2, 4), 16)
    const b = Number.parseInt(hex.substring(4, 6), 16)

    alpha = Math.min(Math.max(alpha ?? 1, 0), 1)

    return `rgba(${r}, ${g}, ${b}, ${alpha})`
  }

  /**
   * Gets rgba color from theme colors (for example 'blue.500')
   */
  function getColor(colorPath: string, alpha?: number, returnHex?: boolean) {
    const hexColor = get(colors, colorPath)

    if (returnHex) {
      return hexColor
    }

    if (
      !hexColor
      || typeof hexColor !== 'string'
      || !hexColor.startsWith('#')
    ) {
      return undefined
    }

    alpha = Math.min(Math.max(alpha ?? 1, 0), 1)

    const r = Number.parseInt(hexColor.substring(1, 3), 16)
    const g = Number.parseInt(hexColor.substring(3, 5), 16)
    const b = Number.parseInt(hexColor.substring(5, 7), 16)

    return `rgba(${r}, ${g}, ${b}, ${alpha})`
  }

  /**
   * Creates CSS out of the [IStyle] object
   */
  function resolveStyle(
    style?: IItem | null,

    // When true, in case we get a `complex` style and no `icon` property, we
    // add fallback for the `backgroundColor` -> `style.color`
    fillMissingIcon?: boolean,
  ): IItem {
    if (!style) {
      return {}
    }

    if (style.isComplex) {
      return {
        backgroundColor: (style.icon || !fillMissingIcon)
          ? style.backgroundColor
          : (style.backgroundColor ?? style.color),
        color: style.color,
        icon: style.icon,
        border: style.borderColor ? `1px solid ${style.borderColor}` : undefined,
        isComplex: true,
      }
    } else {
      const hexColor = isRgba(style.color) ? rgbaToHex(style.color) : style.color

      return {
        backgroundColor: style.color,
        color: style.color ? invertColor(hexColor) : undefined,
        icon: style.icon,
      }
    }
  }

  /**
   * Gets color from colors.json or falls back to they provided color
   */
  function resolveColor(color: string) {
    return get(colors, color) ?? color
  }

  function getTwNameFromHex(hex: string) {
    return getPaletteHexToTwName().get(hex)
  }

  return {
    invertColor,
    hexToRgb,
    rgbaToHex,
    getColor,
    resolveStyle,
    isHex,
    isRgba,
    resolveColor,
    getTwNameFromHex,
    getColorPreviewStyle,
  }
}
