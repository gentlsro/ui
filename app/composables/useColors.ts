import type { CSSProperties } from 'vue'

// Constants
import colors from '../constants/colors.json'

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

    return {
      backgroundColor: '#f8fafc',
      backgroundImage: 'conic-gradient(#d1d5db 25%, #f8fafc 0 50%, #d1d5db 0 75%, #f8fafc 0)',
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
