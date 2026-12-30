import { themeCss } from './build-themes.mjs'
import { presets } from './dist/presets.js'
import { readFile, writeFile } from 'node:fs/promises'
import postcss from 'postcss'

const native = postcss.parse(await readFile(new URL(import.meta.resolve('react-forminate/styles.css')), 'utf8'))
native.walkRules(rule => {
  if (rule.parent.type === 'atrule' && rule.parent.name.endsWith('keyframes')) return
  rule.selectors = rule.selectors.map(selector => ':where(.fb-renderer) ' + selector)
})
native.walkAtRules('keyframes', rule => {
  const name = rule.params
  rule.params = 'fb-' + name
  native.walkDecls(/^animation(-name)?$/, decl => {
    decl.value = decl.value.split(' ').map(value => value === name ? rule.params : value).join(' ')
  })
})
const sheets = ['styles', 'history', 'i18n', 'canvas', 'compact', 'studio']
const editor = await Promise.all(sheets.map(name => readFile('src/' + name + '.css', 'utf8')))
await writeFile('dist/styles.css', native.toString() + '\n' + editor.join('\n') + '\n' + await themeCss(presets))
