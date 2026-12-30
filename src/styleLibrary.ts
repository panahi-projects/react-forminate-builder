import { generate, ident, parse, walk, type CssNode } from 'css-tree'
import type { CSSProperties } from 'react'

export type StyleFile = { name: string; css: string; disabled?: boolean }
export type StyleLibrary = { project: StyleFile[]; form: StyleFile[] }

export const emptyLibrary: StyleLibrary = { project: [], form: [] }

function parseCss(text: string, context: 'stylesheet' | 'declarationList') {
  return parse(text, {
    context, positions: true, parseCustomProperty: true,
    onParseError(error) { throw error },
  })
}

function external(node: CssNode) {
  return node.type === 'Url' || node.type === 'Raw' ||
    (node.type === 'Function' && /^(?:url|(?:-webkit-)?image-set|src|image)$/i.test(ident.decode(node.name)))
}

export function analyzeSheet(text: string) {
  const classes = new Set<string>()
  let skipped = 0
  try {
    const ast = parseCss(text, 'stylesheet')
    walk(ast, function (node, item, list) {
      if (node.type === 'Atrule' && (!node.block || !['media', 'supports', 'layer', 'container'].includes(node.name))) {
        list.remove(item)
        skipped++
        return walk.skip
      }
      if (node.type === 'ClassSelector') classes.add(ident.decode(node.name))
      if (node.type === 'Declaration') {
        let blocked = false
        walk(node.value, child => {
          if (external(child)) { blocked = true; return walk.break }
        })
        if (blocked) { list.remove(item); skipped++ }
      }
    })
    return { css: generate(ast), classes: [...classes], skipped, error: '' }
  } catch (error) {
    return { css: '', classes: [], skipped: 0, error: error instanceof Error ? error.message : 'Invalid CSS' }
  }
}

export function compileSheets(library: StyleLibrary) {
  const sheets = [...library.project, ...library.form].filter(f => !f.disabled).map(f => analyzeSheet(f.css))
  return {
    classes: [...new Set(sheets.flatMap(s => s.classes))].sort(),
    css: sheets.map(s => s.css).join('\n'),
  }
}

const kebab = (name: string) => name.startsWith('--') ? name : name.replace(/[A-Z]/g, c => '-' + c.toLowerCase()).replace(/^ms-/, '-ms-')
const camel = (name: string) => name.startsWith('--') ? name : name.replace(/^-ms-/, 'ms-').replace(/-([a-z])/g, (_, c) => c.toUpperCase())
const unitless = /^(?:opacity|fontWeight|lineHeight|zIndex|order|flex|flexGrow|flexShrink|scale|zoom|gridRow|gridColumn|aspectRatio|columnCount|animationIterationCount|fillOpacity|strokeWidth|--.*)$/

export function declarations(styles?: CSSProperties) {
  return Object.entries(styles ?? {}).filter(([, v]) => v != null).map(([key, v]) =>
    kebab(key) + ': ' + v + (typeof v === 'number' && v !== 0 && !unitless.test(key) ? 'px' : '') + ';').join('\n')
}

export function inlineStyle(text: string, original?: CSSProperties): CSSProperties {
  const ast = parseCss(text, 'declarationList')
  if (ast.type !== 'DeclarationList') throw Error('Use property: value; declarations.')
  const values = new Map<string, unknown>()
  ast.children.forEach(node => {
    if (node.type !== 'Declaration' || node.important) throw Error('Use declarations without selectors or !important.')
    walk(node.value, child => { if (external(child)) throw Error('External resources are disabled.') })
    const name = node.property
    const value = generate(node.value)
    if (!value || (typeof CSS !== 'undefined' && !CSS.supports(name, value))) throw Error(name + ': ' + value)
    const key = camel(name)
    const previous = original?.[key as keyof CSSProperties]
    values.set(key, typeof previous === 'number' && declarations({ [key]: previous }) === name + ': ' + value + ';' ? previous : value)
  })
  return Object.fromEntries(values)
}
