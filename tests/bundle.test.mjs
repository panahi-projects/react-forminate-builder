import test from 'node:test'
import assert from 'node:assert/strict'
import { createFormBundle, readFormBundle } from '../dist/bundle.js'
import { createForm } from '../dist/schema.js'

const styles = {
  project: [{ name: 'shared.css', css: '.accent { color: red }' }],
  form: [{ name: 'old.css', css: '.unused {}', disabled: true }],
}

test('form packages snapshot only active styles and preserve locale and artwork', () => {
  const schema = createForm()
  schema.fields = [{ type: 'text', fieldId: 'user', className: 'accent' }]
  const saved = createFormBundle(schema, styles, 'fa', 'paper-plane')
  assert.equal(saved.styleSheets.form.length, 0)
  assert.equal(styles.form.length, 1)
  assert.deepEqual(readFormBundle(JSON.stringify(saved)), saved)
})

test('reject unknown packages, invalid file payloads and invalid nested schemas', () => {
  const saved = createFormBundle(createForm(), styles, 'en')
  for (const patch of [{ format: 'custom' }, { locale: 'other' }, { headerArtId: {} },
    { styleSheets: { project: [null], form: [] } }, { schema: { fields: 'none' } }]) {
    assert.throws(() => readFormBundle(JSON.stringify({ ...saved, ...patch })))
  }
})
