import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it, vi } from 'vitest'
import { h } from 'vue'
import type { Component } from 'vue'
import Field from '../Field/Field.vue'
import FieldWithFormatter from '../Field/FieldWithFormatter.vue'
import YearMonthSelector from '../YearMonthSelector/YearMonthSelector.vue'
import Form from '../Form/Form.vue'
import Selector from '../Selector/Selector.vue'
import ChipInput from './ChipInput/ChipInput.vue'
import ColorInput from './ColorInput/ColorInput.vue'
import CurrencyInput from './CurrencyInput/CurrencyInput.vue'
import DateInput from './DateInput/DateInput.vue'
import DateTimeFullInput from './DateTimeFullInput/DateTimeFullInput.vue'
import DurationInput from './DurationInput/DurationInput.vue'
import FileInput from './FileInput/FileInput.vue'
import FileInputSimple from './FileInput/FileInputSimple.vue'
import IconInput from './IconInput/IconInput.vue'
import NumberInput from './NumberInput/NumberInput.vue'
import TextArea from './TextArea/TextArea.vue'
import SearchInput from './TextInput/SearchInput.vue'
import TextInput from './TextInput/TextInput.vue'
import TimeInput from './TimeInput/TimeInput.vue'

const fields: Record<string, Component> = {
  TextInput,
  SearchInput,
  TextArea,
  NumberInput,
  CurrencyInput,
  DurationInput,
  DateInput,
  DateTimeFullInput,
  TimeInput,
  ColorInput,
  IconInput,
  ChipInput,
  Selector,
  FileInput,
  FileInputSimple,
  YearMonthSelector,
  Field,
  FieldWithFormatter,
}

it.for(Object.keys(fields))('%s respects validation visibility and marker overrides', async (name, { onTestFinished }) => {
  const validation = { path: 'value', isRequired: true, isValidationVisible: false, messages: ['Required'] }
  const field = await mountSuspended(fields[name]!, { props: { label: 'Value', validation } })
  onTestFinished(() => field.unmount())
  const label = '[data-slot="label"][data-required]'
  const invalid = '[data-slot="control"][aria-invalid="true"]'
  expect(field.find(label).exists()).toBe(true)
  expect(field.find(invalid).exists()).toBe(false)
  await field.setProps({ required: false, validation: { ...validation, isValidationVisible: true } })
  expect(field.find(label).exists()).toBe(false)
  expect(field.get(invalid).attributes('aria-describedby')).toBe(field.get('[role="alert"]').attributes('id'))
  expect(field.get('[role="alert"]').text()).toBe('Required')
  await field.setProps({ validation, errors: ['Server error'] })
  expect(field.get('[role="alert"]').text()).toBe('Server error')
})

it('skips disabled errors and focuses the first available field', async ({ onTestFinished }) => {
  const form = await mountSuspended(Form, {
    attachTo: document.body,
    props: { focusFirstInput: false },
    slots: {
      default: () => [
        h(TextInput, { errors: ['Unavailable'], disabled: true }),
        h(FileInput, { errors: ['Missing file'] }),
        h(TextInput, { errors: ['Missing name'] }),
      ],
    },
  })
  onTestFinished(() => form.unmount())
  await form.get('form').trigger('submit')
  await vi.waitFor(() => expect(document.activeElement).toBe(form.get('.file-input [data-slot="control"]').element))
})
