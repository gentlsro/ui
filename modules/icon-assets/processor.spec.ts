// @vitest-environment node
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import { Worker } from 'node:worker_threads'
import { afterEach, expect, it } from 'vitest'
import { createIconAssetProcessor, ICON_ASSETS_DIRECTORY_ENV, iconAssetProcessor } from './processor.ts'

const svg = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M1 1h2"/></svg>'
const meta = { collection: 'lucide', name: 'check', svg }
const directories: string[] = []

function createDirectory() {
  const directory = mkdtempSync(join(tmpdir(), 'icon-assets-'))
  directories.push(directory)

  return directory
}

function maskRule() {
  return {
    '--un-icon': `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`,
    '-webkit-mask': 'var(--un-icon) no-repeat',
    'mask': 'var(--un-icon) no-repeat',
  }
}

afterEach(() => {
  delete process.env[ICON_ASSETS_DIRECTORY_ENV]
  directories.splice(0).forEach(directory => rmSync(directory, { recursive: true, force: true }))
})

it('writes a standalone SVG once and points mask rules at it', () => {
  const directory = createDirectory()
  const processIcon = createIconAssetProcessor({ directory })
  const first = maskRule()
  const second = maskRule()

  processIcon(first, meta)
  processIcon(second, meta)

  const files = readdirSync(directory).filter(file => file.endsWith('.svg'))
  const [file] = files

  expect(files).toHaveLength(1)
  expect(file).toMatch(/^lucide-check\.[\w-]{8}\.svg$/)
  expect(readFileSync(join(directory, file!), 'utf8')).toBe(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))
  expect(first['--un-icon']).toBe(`url(/_icons/${file})`)
  expect(second).toEqual(first)
  expect(first.mask).toBe('var(--un-icon) no-repeat')
})

it('serves rewritten rules from the configured baseURL', () => {
  const processIcon = createIconAssetProcessor({ directory: createDirectory(), baseURL: '/base/_icons' })
  const rule = {
    'background': `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}") no-repeat`,
    'background-size': '100% 100%',
  }

  processIcon(rule, { ...meta, collection: 'emojione', name: 'flag-for-czechia' })

  expect(rule.background).toMatch(/^url\(\/base\/_icons\/emojione-flag-for-czechia\.[\w-]{8}\.svg\) no-repeat$/)
  expect(rule['background-size']).toBe('100% 100%')
})

it('leaves inline SVG in place when no app configured a directory', () => {
  const rule = maskRule()
  const before = rule['--un-icon']

  iconAssetProcessor(rule, meta)

  expect(rule['--un-icon']).toBe(before)

  process.env[ICON_ASSETS_DIRECTORY_ENV] = createDirectory()
  iconAssetProcessor(rule, meta)

  expect(rule['--un-icon']).toMatch(/^url\(\/_icons\/lucide-check\.[\w-]{8}\.svg\)$/)
})

it('publishes deterministic hashed assets and merges client/SSR mask/background metadata', () => {
  const directory = mkdtempSync(join(tmpdir(), 'native-icon-assets-'))
  try {
    const client = createIconAssetProcessor({ directory })
    const server = createIconAssetProcessor({ directory })
    const meta = { collection: 'demo', name: 'mark', svg: '<svg viewBox="0 0 24 24"><path fill="black" d="M0 0h24v24z"/></svg>' }
    const mask = { '--un-icon': 'url("data:image/svg+xml,test")', 'color': 'currentColor' }
    client(mask, meta)
    server({ ...mask }, meta)
    const background = { background: 'url("data:image/svg+xml,test") no-repeat center / 100% 100%' }
    server(background, { ...meta, name: 'color', svg: meta.svg.replace('black', 'red') })
    const files = readdirSync(directory)
    expect(files.filter(file => file.endsWith('.svg'))).toHaveLength(2)
    const manifest = JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8'))
    expect(manifest['demo:mark'].mode).toBe('mask')
    expect(manifest['demo:color'].mode).toBe('background')
    expect(mask['--un-icon']).toBe(`url(${manifest['demo:mark'].url})`)
    expect(background.background).toContain(manifest['demo:color'].url)
    expect(background.background).toContain('no-repeat center')
    expect(mask.color).toBe('currentColor')
    const source = readFileSync(join(directory, manifest['demo:mark'].url.split('/').at(-1)), 'utf8')
    expect(source).toContain('xmlns="http://www.w3.org/2000/svg"')
    expect(manifest['demo:mark'].url).not.toBe(manifest['demo:color'].url)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

it('publishes complete JSON and retains every icon from concurrent build workers', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'native-icon-assets-parallel-'))
  const moduleURL = pathToFileURL(resolve('packages/UI/modules/icon-assets/processor.ts')).href
  try {
    await Promise.all(Array.from({ length: 4 }, (_, worker) => new Promise<void>((resolve, reject) => {
      const child = new Worker(`
        const { workerData, parentPort } = require('node:worker_threads')
        import(workerData.moduleURL).then(({ createIconAssetProcessor }) => {
          const processIcon = createIconAssetProcessor({ directory: workerData.directory })
          for (let index = 0; index < 40; index++) {
            processIcon({ '--un-icon': 'url("data:image/svg+xml,test")' }, {
              collection: 'concurrent', name: 'worker-' + workerData.worker + '-' + index,
              svg: '<svg viewBox="0 0 24 24"><path fill="black" d="M0 0h24v24z"/></svg>',
            })
          }
          parentPort.postMessage('complete')
        }).catch(error => { throw error })
      `, { eval: true, workerData: { directory, moduleURL, worker } })
      child.on('error', reject)
      child.on('exit', code => code === 0 ? resolve() : reject(new Error(`Icon worker exited ${code}`)))
    })))
    const manifest = JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8'))
    expect(Object.keys(manifest)).toHaveLength(160)
    for (const asset of Object.values(manifest) as { url: string }[]) {
      expect(readFileSync(join(directory, asset.url.split('/').at(-1)!), 'utf8')).toContain('</svg>')
    }
    expect(readdirSync(directory).filter(file => file.endsWith('.tmp') || file.endsWith('.lock'))).toEqual([])
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
