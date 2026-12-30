import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { VueWrapper } from '@vue/test-utils'
import { h } from 'vue'
import { expect, it, onTestFinished, vi } from 'vitest'

import FileChip from './FileChip.vue'
import FileInput from './FileInput.vue'
import FileInputSimple from './FileInputSimple.vue'

const file = (name: string, type = 'image/png') => new File(['x'], name, { type })
const stored = (id: number) => ({ id, name: `${id}.pdf`, path: `/files/${id}.pdf`, type: 'application/pdf', size: 1 })

async function mountInput(component: any, props: Record<string, unknown> = {}, slots = {}) {
  const wrapper: VueWrapper<any> = await mountSuspended(component, {
    attachTo: document.body,
    props: { 'modelValue': [], 'onUpdate:modelValue': (modelValue: unknown) => wrapper.setProps({ modelValue }), ...props } as any,
    slots,
  })
  onTestFinished(() => wrapper.unmount())

  async function pick(...files: File[]) {
    const input = wrapper.get('input[type="file"]').element as HTMLInputElement
    // (the picker sets up the input when it opens)
    input.click = () => {}
    ;(wrapper.get('[data-slot="control"]').element as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    Object.defineProperty(input, 'files', { value: files, configurable: true })
    input.dispatchEvent(new Event('change'))
    await nextTick()
  }

  return { wrapper, pick }
}

it('says which files were not added and why, until the files change', async () => {
  const { wrapper, pick } = await mountInput(FileInput, { accept: 'image/*', noPreview: true })

  await pick(file('a.png'), file('b.png'), file('c.exe', 'application/x-msdownload'))
  expect((wrapper.props('modelValue') as any[]).map(item => item.name)).toEqual(['a.png'])
  expect(wrapper.emitted('filesRejected')?.[0]?.[0]).toMatchObject([{ name: 'b.png' }, { name: 'c.exe' }])
  await vi.waitFor(() => {
    expect(wrapper.text()).toContain('b.png')
    expect(wrapper.text()).toContain('c.exe')
  })

  await pick(file('d.png'))
  await vi.waitFor(() => expect(wrapper.text()).not.toContain('c.exe'))
  expect(wrapper.emitted('filesRejected')).toHaveLength(1)
})

it('moves the focus to the next file after a removal, then to the field', async () => {
  const { wrapper } = await mountInput(FileInput, { multi: true, modelValue: [stored(1), stored(2)] })
  const remove = () => wrapper.findAll('.file-preview__remove')

  ;(remove()[0]!.element as HTMLElement).focus()
  await remove()[0]!.trigger('click')
  await vi.waitFor(() => expect(remove()).toHaveLength(1))
  await vi.waitFor(() => expect(document.activeElement).toBe(remove()[0]!.element))

  await remove()[0]!.trigger('click')
  await vi.waitFor(() => expect(document.activeElement).toBe(wrapper.get('[data-slot="control"]').element))
})

it('does not draw the empty prompt over custom content', async () => {
  const { wrapper } = await mountInput(FileInput)
  expect(wrapper.find('.file-input__empty').exists()).toBe(true)

  const { wrapper: custom } = await mountInput(FileInput, {}, { default: () => h('p', 'Drop your logo') })
  expect(custom.text()).toContain('Drop your logo')
  expect(custom.find('.file-input__empty').exists()).toBe(false)
})

it('gives the chips the download URL, and no download button before the upload', async () => {
  const downloadUrl = 'https://example.com/file'
  const { wrapper } = await mountInput(FileInputSimple, { downloadUrl, modelValue: [stored(1), new FileModel({ file: file('new.png') })] })
  const chips = wrapper.findAllComponents(FileChip)

  expect(chips.map(chip => chip.props('downloadUrl'))).toEqual([downloadUrl, downloadUrl])
  expect(chips.map(chip => chip.find('[aria-label="Download file"]').exists())).toEqual([true, false])
})
