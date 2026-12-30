import { readFile } from 'node:fs/promises'
import postcss from 'postcss'
import { compile } from 'tailwindcss'

const read = name => readFile(new URL(import.meta.resolve(name)), 'utf8')

async function extract(file, allowed) {
  const source = postcss.parse(await read(file))
  const rules = []
  for (const rule of source.nodes) {
    if (rule.type !== 'rule') continue
    const selectors = rule.selectors.filter(selector => allowed.test(selector))
    if (!selectors.length) continue
    rule.selectors = selectors
    rules.push(rule.toString())
  }
  return rules.join('')
}

export async function themeCss(presets) {
  const classes = Object.values(presets['Tailwind CSS'].classNames).join(' ').split(' ')
  const compiler = await compile(await read('tailwindcss/theme.css') + '\n@tailwind utilities;')
  const scope = (name, css) =>
    `@scope (.fb-renderer:has(.${name})) { ${css.replaceAll(':root', ':scope')} }`
  const ant = await extract('antd/dist/antd.min.css', /^\.ant-(?:input|btn|btn-primary|form-item-label)(?![\w-])/)
  const bootstrap = await extract('bootstrap/dist/css/bootstrap.min.css',
    /^(?::root|\.(?:form-control|form-select|form-label|form-check-input|form-check-label|form-text|invalid-feedback|d-block|mt-3|btn|btn-primary|btn-secondary)(?![\w-]))/)
  const licenses = await Promise.all(['antd','bootstrap','tailwindcss'].map(async name =>
    '/*! ' + name + '\n' + await readFile('node_modules/' + name + '/LICENSE', 'utf8') + ' */'))
  return [...licenses, scope('fb-ant', ant), scope('fb-bootstrap', bootstrap),
    scope('fb-tailwind', compiler.build(classes))].join('\n')
}
