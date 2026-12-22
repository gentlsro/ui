// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, it, onTestFinished } from 'vitest'
import { createIconCssGenerator, extractIconNames } from './generator.ts'

function fixture() {
  const cwd = mkdtempSync(join(tmpdir(), 'icon-generator-'))
  onTestFinished(() => rmSync(cwd, { recursive: true, force: true }))

  function write(path: string, contents: string) {
    const file = join(cwd, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, contents)
  }

  return { cwd, write }
}

function collection(prefix: string, name: string) {
  return JSON.stringify({
    prefix,
    icons: { [name]: { body: '<path fill="currentColor" d="M1 1h2"/>' } },
  })
}

it('resolves individual collections installed by a host and its layers without the full pack', async () => {
  const host = fixture()
  const layer = fixture()
  host.write('node_modules/@iconify-json/brand/icons.json', collection('brand', 'mark'))
  layer.write('node_modules/@iconify-json/layer-icons/icons.json', collection('layer-icons', 'arrow-up'))
  host.write('client/assets/icons/logo.svg', '<svg viewBox="0 0 16 16"><path fill="red" d="M1 1h2"/></svg>')

  const generator = createIconCssGenerator({ cwd: host.cwd, layerRoots: [layer.cwd] })
  const names = extractIconNames('i-brand:mark i-layer-icons:arrow-up i-layer-icons-arrow-up i-custom:logo')
  expect(await generator.add(names)).toBe(true)
  expect(await generator.add(names)).toBe(false)
  expect(await generator.add(['i-brand:unknown', 'i-no-such-pack:missing'])).toBe(false)

  const css = await generator.css()
  expect(css).toContain('.i-brand\\:mark{--icon:')
  expect(css).toContain('.i-layer-icons\\:arrow-up{--icon:')
  expect(css).toContain('.i-layer-icons-arrow-up{--icon:')
  expect(css).toContain('.i-custom\\:logo{background:')
  // A rule per icon, then what the mask icons share; a coloured icon keeps its own size
  const rules = css.split('\n')
  expect(rules).toHaveLength(5)
  expect(rules[4]).toMatch(/^\.i-brand\\:mark,\.i-layer-icons-arrow-up,\.i-layer-icons\\:arrow-up\{.*mask:var\(--icon\) no-repeat;.*background-color:currentColor;/)
  expect(css).toMatch(/\.i-custom\\:logo\{background:[^\n]*background-size:100% 100%;/)
})

it('still supports a host with @iconify/json alongside individual collections', async () => {
  const { cwd, write } = fixture()
  write('node_modules/@iconify/json/collections.json', '{"legacy":{}}')
  write('node_modules/@iconify/json/json/legacy.json', collection('legacy', 'flag'))
  write('node_modules/@iconify-json/brand/icons.json', collection('brand', 'mark'))

  const generator = createIconCssGenerator({ cwd })
  await generator.add(['i-legacy:flag', 'i-brand:mark'])
  const css = await generator.css()
  expect(css).toContain('.i-legacy\\:flag{')
  expect(css).toContain('.i-brand\\:mark{')
})

it('surfaces corrupt installed data instead of silently omitting icons', async () => {
  const { cwd, write } = fixture()
  write('node_modules/@iconify-json/broken/icons.json', '{')

  await expect(createIconCssGenerator({ cwd }).add(['i-broken:mark'])).rejects.toThrow(SyntaxError)
})
