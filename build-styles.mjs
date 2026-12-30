import { readFile } from 'node:fs/promises'
import postcss from 'postcss'
import { themeCss } from './build-themes.mjs'

export async function builderCss(presets) {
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
  return [native.toString(), ...editor, await themeCss(presets)].join('\n')
}

export async function portableModule(css) {
  const inter = 'node_modules/@fontsource-variable/inter/'
  const license = await readFile(inter + 'LICENSE', 'utf8')
  const font = await readFile(inter + 'files/inter-latin-wght-normal.woff2', 'base64')
  const face = `@font-face{font-family:FBInter;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 900;font-display:swap}`
  const rules = postcss.parse(css)
  rules.walkDecls(decl => {
    decl.value = decl.value.replace(/(-?(?:\d*\.)?\d+)rem\b/g, (_, n) => Number(n) * 16 + 'px')
  })
  return `/*! ${license} */
export const fontFace = ${JSON.stringify(face)}
export const styles = ${JSON.stringify(rules.toString())}
`
}
