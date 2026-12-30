import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzeSheet, compileSheets, declarations, inlineStyle } from '../dist/styleLibrary.js'

test('extracts escaped, compound and nested class names without matching comments or decimals', () => {
  const { classes, css, skipped } = analyzeSheet(String.raw`
    /* .ignore */ @import url('theme.css');
    .one.two:hover { margin: .5rem; background: url('/image'); }
    @media (min-width: 12px) { .md\:flex { display: flex } }
    .foo { --asset: image-set("private" 1x); }
  `)
  assert.deepEqual(classes, ['one', 'two', 'md:flex', 'foo'])
  assert.doesNotMatch(css, /import|url|private/)
  assert.equal(skipped, 3)
})

test('applies active project sheets before local sheets and skips invalid drafts', () => {
  const result = compileSheets({
    project: [{ name: 'base.css', css: '.a{color:red}' }, { name: 'b.css', css: '.b{color:red}', disabled: true }],
    form: [{ name: 'draft.css', css: '.broken { nothing }' }, { name: 'local.css', css: '.a{color:blue}' }],
  })
  assert.deepEqual(result.classes, ['a'])
  assert.ok(result.css.indexOf('red') < result.css.indexOf('blue'))
})

test('inline CSS preserves React dimensions, unitless numbers and CSS variables', () => {
  const original = { paddingLeft: 8, opacity: 0.7, fontWeight: 500, '--brand-color': 'purple' }
  assert.deepEqual(inlineStyle(declarations(original), original), original)
  assert.deepEqual(inlineStyle('background-color: var(--brand-color);'), { backgroundColor: 'var(--brand-color)' })
  assert.deepEqual(inlineStyle('', original), {})
})

test('inline declarations reject selectors, priorities and external references', () => {
  for (const css of ['.a { color: red; }', 'color:red!important;', 'background:url(logo.svg);',
    'background:image-set("photo.webp" 1x);', String.raw`background:u\72l("photo.webp");`]) {
    assert.throws(() => inlineStyle(css))
  }
})
