import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { moveNode } from '../Tree/functions/move-node'
import TreeDms from './TreeDms.vue'
import type { ITreeDmsError } from './types/tree-dms-props.type'

type IDroppedEntry = { name: string, children?: IDroppedEntry[] }

const file = (name: string): IDroppedEntry => ({ name })
const folder = (name: string, children: IDroppedEntry[]): IDroppedEntry => ({ name, children })

/** The dropped entry as the browser gives it */
function toFileSystemEntry({ name, children }: IDroppedEntry): unknown {
  if (!children) {
    return { name, isFile: true, file: (resolve: (file: File) => void) => resolve(new File([''], name, { type: 'text/plain' })) }
  }

  const batches = [children.map(toFileSystemEntry), []]

  return {
    name,
    isFile: false,
    createReader: () => ({ readEntries: (resolve: (entries: unknown[]) => void) => resolve(batches.shift() ?? []) }),
  }
}

async function mountTree(props: Record<string, unknown> = {}) {
  const errors: ITreeDmsError[] = []
  const wrapper = await mountSuspended(TreeDms, {
    attachTo: document.body,
    props: {
      'modelValue': [],
      'treeProps': { labelKey: 'name', dndConfig: { enabled: true } },
      'onError': (error: ITreeDmsError) => errors.push(error),
      'onUpdate:modelValue': (value: IItem[]) => wrapper.setProps({ modelValue: value }),
      ...props,
    } as any,
  })
  onTestFinished(() => wrapper.unmount())
  // (the DOM of the tests has no layout, so a drop is always on the empty area)
  document.elementsFromPoint ??= () => []

  function drop(...entries: IDroppedEntry[]) {
    const items = entries.map(entry => ({ kind: 'file', type: '', webkitGetAsEntry: () => toFileSystemEntry(entry) }))
    const event = new Event('drop', { bubbles: true, cancelable: true })
    Object.assign(event, { clientX: 0, clientY: 0, dataTransfer: { items, files: [], types: ['Files'] } })
    ;(wrapper.vm as any).getTreeStore().treeEl.value.dispatchEvent(event)

    return event
  }

  /** The tree as nested names */
  function names(items = wrapper.props('modelValue') as IItem[]): unknown[] {
    return items.map(item => item.type === 'folder' ? { [item.name]: names(item.children) } : item.name)
  }

  return { wrapper, errors, drop, names }
}

describe('files dropped on TreeDms', () => {
  it('puts files into their own folder when folders share a name', async () => {
    const { drop, names } = await mountTree()

    drop(
      folder('2025', [folder('invoices', [file('a.txt')])]),
      folder('2026', [folder('invoices', [folder('invoices', [file('b.txt')]), file('c.txt')])]),
    )

    await vi.waitFor(() => expect(names()).toEqual([
      { 2025: [{ invoices: ['a.txt'] }] },
      { 2026: [{ invoices: [{ invoices: ['b.txt'] }, 'c.txt'] }] },
    ]))
  })

  it('skips an item that fails with everything in it, reports it and goes on with the rest', async () => {
    const fnc = vi.fn(({ item }) => {
      if (item.name === 'private') {
        throw new Error('Not allowed')
      }

      return { id: item.name, name: item.name, type: 'type' in item ? 'file' : 'folder', children: [] }
    })
    const { drop, errors, names } = await mountTree({ dropZoneConfig: { fnc } })

    drop(folder('private', [file('secret.txt'), folder('deeper', [])]), file('last.txt'))

    await vi.waitFor(() => expect(names()).toEqual(['last.txt']))
    expect(errors).toEqual([{ action: 'drop', item: expect.objectContaining({ name: 'private' }), error: new Error('Not allowed') }])
    expect(fnc.mock.calls.map(([{ item }]) => item.name)).toEqual(['private', 'last.txt'])
  })

  it('takes no files while the drop zone is off', async () => {
    const fnc = vi.fn()
    const { wrapper, drop, names } = await mountTree({ dropZoneConfig: { enabled: false, fnc } })

    const event = drop(file('a.txt'))
    // The browser does not open the file instead
    expect(event.defaultPrevented).toBe(true)
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(fnc).not.toHaveBeenCalled()

    // Read at the drop, so it can be switched on later
    await wrapper.setProps({ dropZoneConfig: { enabled: true } } as any)
    drop(file('b.txt'))
    await vi.waitFor(() => expect(names()).toEqual(['b.txt']))
  })
})

describe('failed changes in TreeDms', () => {
  const item = { id: 1, name: 'a.txt', type: 'file' }
  const error = new Error('No connection')
  const fail = async () => {
    throw error
  }

  it('reports a failed move and leaves the node in place', async () => {
    const { wrapper, errors, names } = await mountTree({
      modelValue: [item, { id: 2, name: 'docs', type: 'folder', children: [] }],
      modifiers: { onItemMove: fail },
    })
    const store = (wrapper.vm as any).getTreeStore()

    await moveNode({
      getStore: () => store,
      nodeToMove: store.nodeById.value[1],
      dragMeta: { targetParent: store.nodeById.value[2] },
      mode: 'parent',
    })

    expect(errors).toEqual([{ action: 'move', item: expect.objectContaining({ id: 1 }), error }])
    expect(names()).toEqual(['a.txt', { docs: [] }])
  })

  it('reports a failed rename', async () => {
    const { wrapper, errors } = await mountTree({ modelValue: [item], modifiers: { onItemRename: fail } })
    const store = (wrapper.vm as any).getStore()

    store.nodeEditing.value = (wrapper.vm as any).getTreeStore().nodeById.value[1]
    await nextTick()
    const name = await vi.waitFor(() => wrapper.get('.file__name'))
    name.element.textContent = 'b.txt'
    await name.trigger('blur')

    await vi.waitFor(() => expect(errors).toEqual([{ action: 'rename', item: expect.objectContaining({ name: 'b.txt' }), error }]))
  })

  it('gives a delete its folder, reports a failed one and keeps the node', async () => {
    const folder = { id: 2, name: 'docs', type: 'folder', children: [item] }
    const onItemDelete = vi.fn(fail)
    const { wrapper, errors, names } = await mountTree({
      modelValue: [folder],
      treeProps: { labelKey: 'name', collapseConfig: { expandedLevelOnInit: 1 } },
      contextMenuConfig: { enabled: true, deleteConfirmation: 'on-request' },
      modifiers: { onItemDelete },
    })
    const name = await vi.waitFor(() => wrapper.get('.file__name'))
    // (the search field takes the focus on mount, which hides any open menu)
    await vi.waitFor(() => expect(document.activeElement?.tagName).toBe('INPUT'))
    await name.trigger('contextmenu', { button: 2 })
    const button = await vi.waitFor(() => {
      const found = [...document.querySelectorAll('button')].find(el => el.classList.contains('text-danger-ink'))
      expect(found).toBeDefined()

      return found!
    })
    button.click()

    await vi.waitFor(() => expect(errors).toEqual([{ action: 'delete', item: expect.objectContaining({ id: 1 }), error }]))
    expect(names()).toEqual([{ docs: ['a.txt'] }])
    expect(onItemDelete).toHaveBeenCalledWith({ item: expect.objectContaining({ id: 1 }), parent: expect.objectContaining({ id: 2 }) })
  })

  it('logs the error when nobody handles it', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    onTestFinished(() => log.mockRestore())
    const { drop } = await mountTree({ onError: undefined, dropZoneConfig: { fnc: fail } })

    drop(file('a.txt'))

    await vi.waitFor(() => expect(log).toHaveBeenCalledWith(expect.stringContaining('[TreeDms]'), error))
  })
})
