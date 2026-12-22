import { defaultIconProps, getIconData } from '@iconify/utils'
import { generateItemCSSRules } from '@iconify/utils/lib/css/common'
import type { RuntimeIcon } from '../../app/types/runtime-icon.type'

// (`@iconify/types` comes only through `@iconify/utils`)
export type IconifyJSON = Parameters<typeof getIconData>[0]

/** The icon `<collection>:<id>` out of its collection's data, as a data URL the page shows by itself */
export function collectionIcon(name: string, data: IconifyJSON | null | undefined): RuntimeIcon {
  const icon = data && getIconData(data, name.split(':')[1] ?? '')
  if (!icon) {
    return { name, status: 'missing' }
  }
  const mode = icon.body.includes('currentColor') ? 'mask' : 'background'
  const rules = generateItemCSSRules({ ...defaultIconProps, ...icon }, { mode })
  const url = String(rules[mode === 'mask' ? 'mask-image' : 'background-image'])

  return { name, status: 'ready', mode, url: url.slice(5, -2) }
}
