import test from 'node:test'
import assert from 'node:assert/strict'
import { record } from '../dist/history.js'
import { createForm } from '../dist/schema.js'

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
