import test from 'node:test'
import assert from 'node:assert/strict'
import { record, restoreField } from '../dist/history.js'
import { createForm, placements, remove } from '../dist/schema.js'

const empty = { changes: [], cursor: 0, truncated: false }
const state = title => ({ schema: { ...createForm(), title }, id: null })

test('the last 30 changes keep their baseline, and a branch replaces the redo path', () => {
  let timeline = empty
  for (let i = 0; i < 35; i++) timeline = record(timeline, state(String(i)), state(String(i + 1)))
  assert.equal(timeline.cursor, 30)
  assert.equal(timeline.changes.length, 30)
  assert.equal(timeline.changes[0].before.schema.title, '5')
  assert.equal(timeline.changes.at(-1).after.schema.title, '35')
  timeline = record({ ...timeline, cursor: 2 }, state('7'), state('other'))
  assert.equal(timeline.cursor, 3)
  assert.deepEqual(timeline.changes.map(c => c.after.schema.title), ['6', '7', 'other'])
})

test('coalescing consecutive typing preserves the original state for undo', () => {
  let timeline = record(empty, state(''), state('a'), 'form.title', undefined, 0)
  timeline = record(timeline, state('a'), state('ab'), 'form.title', undefined, 200)
  timeline = record(timeline, state('ab'), state('abc'), 'form.title', undefined, 1300)
  assert.equal(timeline.cursor, 2)
  assert.equal(timeline.changes[0].before.schema.title, '')
  assert.equal(timeline.changes[0].label, 'ab')
})

test('undo deletion retains newer edits and restores nested position and width', () => {
  const schema = {
    ...createForm(),
    fields: [{ type: 'container', fieldId: 'row', columns: 4, fields: [
      { type: 'text', fieldId: 'first', gridColumn: 1 },
      { type: 'text', fieldId: 'second', gridColumn: 3 },
    ] }],
  }
  const place = placements(schema)[2]
  const changed = { ...remove(schema, 'second'), title: 'Revised' }
  const restored = restoreField(changed, place)
  assert.equal(restored.schema.title, 'Revised')
  assert.equal(restored.schema.fields[0].fields[1].fieldId, 'second')
  assert.equal(restored.schema.fields[0].itemsParentAttributes.second.colSpan, 3)
})

test('undo deletion keeps new fields that reused an ID and repairs restored references', () => {
  const schema = {
    ...createForm(),
    fields: [{ type: 'group', fieldId: 'name', fields: [
      { type: 'text', fieldId: 'first' },
      { type: 'text', fieldId: 'last', visibility: { dependsOn: 'first', condition: 'equals', value: 'A' } },
    ] }],
  }
  const place = placements(schema)[0]
  const current = { ...schema, fields: [{ type: 'email', fieldId: 'first' }] }
  const restored = restoreField(current, place)
  assert.equal(restored.schema.fields[1].type, 'email')
  assert.equal(restored.schema.fields[0].fields[1].visibility.dependsOn, 'first2')
  assert.equal(restored.schema.fields[0].fields[0].fieldId, 'first2')
})
