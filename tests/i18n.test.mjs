import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { FormBuilder, FormRenderer } from '../dist/index.js'
import { I18nProvider, useI18n } from '../dist/i18n.js'
import { catalog, makeField } from '../dist/catalog.js'

test('Farsi editor localizes its inspector without translating schema values or identifiers', () => {
  const definition = { formId: 'contact', title: 'Contact form', fields: [
    { type: 'text', fieldId: 'number', label: 'Customer name' },
    { type: 'select', fieldId: 'subject', label: 'Subject', options: ['Email', 'Phone'],
      visibility: { dependsOn: 'number', condition: 'not_equals', value: '' } },
  ] }
  const html = renderToString(createElement(FormBuilder, {
    locale: 'fa', defaultValue: definition, defaultSelectedField: 'subject',
    messages: { 'Field type': 'نوع ورودی' },
  }))
  assert.match(html, /lang="fa" dir="rtl"/)
  assert.match(html, /نوع ورودی/)
  assert.match(html, /شرط نمایش/)
  assert.match(html, /گزینهٔ ۱/)
  assert.match(html, /Customer name/)
  assert.match(html, /value="Email"/)
  assert.match(html, /value="number" selected="">number<\/option>/)
  assert.equal(definition.fields[1].options[0], 'Email')
})

test('localized toolbox creates translated defaults with stable types and custom tool labels', () => {
  function Example() {
    const { t } = useI18n()
    const tools = catalog([{ type: 'custom', name: 'Email' }], t).flatMap(group => group.tools)
    const field = makeField(tools.find(tool => tool.type === 'select'), 'status')
    assert.equal(field.type, 'select')
    assert.equal(field.fieldId, 'status')
    assert.equal(field.label, 'فهرست کشویی')
    assert.equal(field.options[2], 'گزینهٔ ۳')
    assert.equal(tools.at(-1).name, 'Email')
    return null
  }
  renderToString(createElement(I18nProvider, { locale: 'fa' }, createElement(Example)))
  assert.equal(catalog([])[0].tools[0].name, 'Short text')
})

test('standalone forms set language and direction for each renderer independently', () => {
  const formData = { formId: 'welcome', title: 'سلام', fields: [] }
  const rtl = renderToString(createElement(FormRenderer, { locale: 'fa', formData }))
  const ltr = renderToString(createElement(FormRenderer, { formData }))
  assert.match(rtl, /lang="fa" dir="rtl"/)
  assert.match(ltr, /lang="en" dir="ltr"/)
})
