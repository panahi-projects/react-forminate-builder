import test from 'node:test'
import assert from 'node:assert/strict'
import { bindActions } from '../dist/FieldBehavior.js'

test('nested bindings resolve registered events only and preserve unrelated handlers', () => {
  const onCustomChange = () => {}
  const onCustomFocus = () => {}
  const inherited = { secret: { onCustomBlur: () => {} } }
  const actions = Object.assign(Object.create(inherited), { lookup: { onCustomChange } })
  const field = {
    type: 'search', fieldId: 'name', events: { onCustomFocus },
    meta: { builderActions: {
      onCustomBlur: 'secret', onCustomClick: 'lookup', onCustomChange: 'lookup', onCustomKeyUp: 'constructor',
    } },
  }
  const schema = { formId: 'search', fields: [{ type: 'group', fieldId: 'filters', fields: [field] }] }
  const result = bindActions(schema, actions)
  assert.deepEqual(result.fields[0].fields[0].events, { onCustomChange, onCustomFocus })
  assert.deepEqual(field.events, { onCustomFocus })
  assert.equal(bindActions(schema), schema)
})
