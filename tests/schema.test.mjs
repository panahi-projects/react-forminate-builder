import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { validateSchema } from 'react-forminate'
import { FormBuilder, FormRenderer, createForm, readSchema } from '../dist/index.js'
import { groups, makeField } from '../dist/catalog.js'
import { changeColumns, columnsOf, duplicate, insert, offlineSchema, placements, remove, renameField, resize } from '../dist/schema.js'

const text = id => ({ type: 'text', fieldId: id, gridColumn: 6 })
const place = (schema, id) => placements(schema).find(p => p.field.fieldId === id)
const sample = () => ({
  ...createForm(), fields: [
    text('first'), text('last'),
    { fieldId: 'row', type: 'container', as: 'div', columns: 2, fields: [text('city'), text('zip')].map(f => ({ ...f, gridColumn: 1 })) },
  ],
})
const row = { parent: 'row', index: 0 }

test('every toolbox type produces a native, serializable React Forminate field', () => {
  const fields = groups.flatMap(group => group.tools.map(t => makeField(t, t.type)))
  const schema = { ...createForm(), fields }
  assert.equal(new Set(fields.map(f => f.type)).size, 20)
  assert.deepEqual(validateSchema(schema).filter(i => i.severity === 'error'), [])
  assert.deepEqual(readSchema(JSON.stringify(schema)), schema)
})

test('dragging across levels preserves valid spans and prevents circular drops', () => {
  const schema = sample()
  const moved = insert(schema, schema.fields[0], row)
  assert.equal(place(moved, 'first').parent, 'row')
  assert.equal(place(moved, 'first').field.gridColumn, 1)
  assert.equal(place(moved, 'row').field.itemsParentAttributes.first.colSpan, 1)
  assert.equal(insert(schema, schema.fields[2], row), schema)
  assert.equal(schema.fields.length, 3)
  const back = insert(moved, place(moved, 'first').field, { parent: null, index: 1 })
  assert.equal(back.fields[1].gridColumn, 12)
  assert.equal(back.fields[2].itemsParentAttributes.first, undefined)
  assert.deepEqual(remove(back, 'row').fields.map(f => f.fieldId), ['last', 'first'])
})

test('reordering within a grid is stable in either direction', () => {
  const schema = sample()
  const next = insert(schema, schema.fields[0], { parent: null, index: 3 })
  assert.deepEqual(next.fields.map(f => f.fieldId), ['last', 'row', 'first'])
  assert.deepEqual(insert(next, next.fields[2], { parent: null, index: 0 }), schema)
  assert.equal(insert(schema, schema.fields[0], { parent: null, index: 1 }), schema)
})

test('grid changes scale top-level widths and honor container column limits', () => {
  const schema = changeColumns(sample(), 6)
  assert.equal(columnsOf(schema), 6)
  assert.deepEqual(schema.fields.map(f => f.gridColumn), [3, 3, 6])
  const resized = resize(schema, place(schema, 'city'), 99, 2)
  assert.deepEqual(resized.fields[2].itemsParentAttributes.city, { colSpan: 2, style: { gridRow: 'span 2' } })
  const single = changeColumns(resized, 1, 'row')
  assert.equal(single.fields[2].itemsParentAttributes.city.colSpan, 1)
  assert.equal(place(single, 'zip').field.gridColumn, 1)
})

test('renaming updates conditions, equality rules, API references, and submit logic', () => {
  const schema = sample()
  const condition = { dependsOn: 'first', condition: 'equals', value: 'first' }
  schema.fields[1].required = { and: [condition] }
  schema.fields[1].validation = [{ equalTo: '{{first}}' }]
  schema.options.submit.disabled = { not: condition }
  schema.fields.push({ fieldId: 'choice', type: 'select', dynamicOptions: {
    endpoint: '/lookup/{{first}}', dependsOn: ['first'], params: { q: 'first' },
  } })
  const next = renameField(schema, 'first', 'name')
  assert.equal(next.fields[1].required.and[0].value, 'first')
  assert.equal(next.fields[1].required.and[0].dependsOn, 'name')
  assert.equal(next.fields[1].validation[0].equalTo, '{{name}}')
  assert.equal(next.options.submit.disabled.not.dependsOn, 'name')
  assert.deepEqual(next.fields[3].dynamicOptions, { endpoint: '/lookup/{{name}}', dependsOn: ['name'], params: { q: 'name' } })
})

test('duplicating a parent assigns distinct child IDs and rewires only internal references', () => {
  const schema = sample()
  schema.fields[2].fields[1].visibility = { dependsOn: ['city', 'last'], condition: 'equals', value: 'A' }
  const cloned = duplicate(schema, place(schema, 'row'))
  assert.equal(cloned.id, 'rowCopy')
  assert.deepEqual(place(cloned.schema, 'zipCopy').field.visibility.dependsOn, ['cityCopy', 'last'])
  assert.deepEqual(validateSchema(cloned.schema).filter(i => i.severity === 'error'), [])
})

test('preview strips API requests recursively without changing exported data', () => {
  const schema = sample()
  schema.fields[2].fields.push({ type: 'select', fieldId: 'api', dynamicOptions: { endpoint: '/options' } })
  assert.equal(place(offlineSchema(schema), 'api').field.dynamicOptions, undefined)
  assert.equal(place(schema, 'api').field.dynamicOptions.endpoint, '/options')
})

test('invalid input cannot replace a form, and registered custom types round-trip', () => {
  for (const data of [{}, { ...sample(), title: {} }, { ...sample(), fields: [text('x'), text('x')] },
    { ...sample(), fields: [text('toString')] }, { ...sample(), options: { layout: { layoutType: 'invalid' } } }]) {
    assert.throws(() => readSchema(JSON.stringify(data)))
  }
  const custom = { formId: 'f', fields: [{ type: 'rating', fieldId: 'stars', meta: { levels: 5 } }] }
  assert.deepEqual(readSchema(JSON.stringify(custom), ['rating']), custom)
})

test('the public components render server-side without a browser', () => {
  const formData = sample()
  assert.match(renderToString(createElement(FormBuilder, { defaultValue: formData })), /Toolbox/)
  assert.match(renderToString(createElement(FormRenderer, { formData })), /<form /)
})
