// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, it, onTestFinished } from 'vitest'
import { createIconCssGenerator } from './generator.ts'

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

it('surfaces corrupt installed data instead of silently omitting icons', async () => {
  const { cwd, write } = fixture()
  write('node_modules/@iconify-json/broken/icons.json', '{')

  await expect(createIconCssGenerator({ cwd }).add(['i-broken:mark'])).rejects.toThrow(SyntaxError)
})
