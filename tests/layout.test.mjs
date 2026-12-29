import test from 'node:test'
import assert from 'node:assert/strict'
import { createForm, insert, sideDrop } from '../dist/schema.js'

const field = (fieldId, gridColumn = 12) => ({ fieldId, gridColumn, type: 'text' })
const row = fields => fields.map(({ fieldId, gridColumn }, index) => ({ id: fieldId, index, width: gridColumn }))

test('inserting before or after an eight-column field fits the four free columns', () => {
  const schema = { ...createForm(), fields: [field('a', 8), field('b')] }
  const first = row(schema.fields.slice(0, 1))
  for (const after of [false, true]) {
    const target = sideDrop(first, first[0], after, 12)
    assert.equal(target.column, after ? 9 : 1)
    assert.equal(target.width, 4)
    const result = insert(schema, field('c'), { ...target, parent: null })
    assert.deepEqual(result.fields, after ? [field('a', 8), field('c', 4), field('b')] : [field('c', 4), field('a', 8), field('b')])
  }
})

test('dragging alongside a full field splits the space and moves the original once', () => {
  const schema = { ...createForm(), fields: [field('a'), field('b')] }
  const first = row(schema.fields.slice(0, 1))
  const target = sideDrop(first, first[0], true, 12, 'b')
  const result = insert(schema, schema.fields[1], { ...target, parent: null })
  assert.equal(target.column, 7)
  assert.deepEqual(result.fields, [field('a', 6), field('b', 6)])
  assert.equal(schema.fields[0].gridColumn, 12)
})

test('reordering within a full row uses the moving field’s space', () => {
  const schema = { ...createForm(), fields: [field('a', 4), field('b', 8)] }
  const cells = row(schema.fields)
  const target = sideDrop(cells, cells[1], true, 12, 'a')
  assert.equal(target.column, 9)
  const moved = insert(schema, schema.fields[0], { ...target, parent: null })
  assert.deepEqual(moved.fields, [field('b', 8), field('a', 4)])
})

test('moving into a nested container synchronizes the parent attributes', () => {
  const container = { type: 'container', fieldId: 'row', columns: 4, fields: [field('a', 2)] }
  const schema = { ...createForm(), fields: [field('b'), { type: 'group', fieldId: 'group', fields: [container] }] }
  const cells = row(container.fields)
  const target = sideDrop(cells, cells[0], true, 4, 'b')
  const moved = insert(schema, schema.fields[0], { ...target, parent: 'row' })
  const nested = moved.fields[0].fields[0]
  assert.deepEqual(nested.fields, [field('a', 2), field('b', 2)])
  assert.equal(nested.itemsParentAttributes.b.colSpan, 2)
  assert.equal(insert(moved, moved.fields[0], { ...target, parent: 'row' }), moved)
})
